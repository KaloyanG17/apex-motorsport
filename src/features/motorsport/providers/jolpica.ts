import "server-only";
import { z } from "zod";
import type { ChampionshipCode } from "@/contracts/common";
import {
  ProviderError,
  type MotorsportDataProvider,
  type RawDriver,
  type RawMeeting,
  type RawResult,
  type RawStanding,
  type RawTeam,
} from "@/contracts/providers";
import { cached } from "@/server/cache";
import { env } from "@/server/env";
import { fetchJson } from "@/server/http";
import { sessionsFromSchedule, meetingWindow } from "../lib/calendar";
import { bestOf, parseLapTime, toFloat, toInt } from "../lib/parse";

/**
 * Jolpica F1 API (Ergast-compatible) — https://github.com/jolpica/jolpica-f1
 * Verified 2026-12-15:
 *  - JSON at `<base>/<season>/<resource>.json`; `limit` max 100, `offset` paging; MRData.total = row count
 *    (for results/qualifying/sprint the rows are RESULT rows, so a race can straddle two pages → merge by round).
 *  - Standings REQUIRE a season (`/drivers/{id}/driverStandings` → 400 "Missing season_year");
 *    per-round snapshots via `/<season>/<round>/driverStandings`.
 *  - No rate-limit headers are returned; documented limits are 4 req/s burst, 500 req/h sustained.
 *    We throttle to ~3.3 req/s and keep a soft hourly budget, and cache every response.
 *  - Biography: only a Wikipedia `url` per driver/constructor/circuit.
 */
export const JOLPICA_ID = "jolpica";
const MIN_INTERVAL_MS = 300;
const HOURLY_BUDGET = 450;
const PAGE = 100;

// ── payload schemas ──
const S = z.string();
const DriverSchema = z.object({
  driverId: S,
  permanentNumber: S.optional(),
  code: S.optional(),
  url: S.optional(),
  givenName: S,
  familyName: S,
  dateOfBirth: S.optional(),
  nationality: S.optional(),
});
const ConstructorSchema = z.object({ constructorId: S, url: S.optional(), name: S, nationality: S.optional() });
const CircuitSchema = z.object({
  circuitId: S,
  url: S.optional(),
  circuitName: S,
  Location: z.object({ lat: S.optional(), long: S.optional(), locality: S.optional(), country: S.optional() }),
});
const DT = z.object({ date: S, time: S.optional() });
const RaceBase = z.object({
  season: S,
  round: S,
  url: S.optional(),
  raceName: S,
  Circuit: CircuitSchema,
  date: S,
  time: S.optional(),
  FirstPractice: DT.optional(),
  SecondPractice: DT.optional(),
  ThirdPractice: DT.optional(),
  Qualifying: DT.optional(),
  Sprint: DT.optional(),
  SprintQualifying: DT.optional(),
  SprintShootout: DT.optional(),
});
const ResultSchema = z.object({
  number: S.optional(),
  position: S.optional(),
  positionText: S.optional(),
  points: S.optional(),
  Driver: DriverSchema,
  Constructor: ConstructorSchema,
  grid: S.optional(),
  laps: S.optional(),
  status: S.optional(),
  Time: z.object({ millis: S.optional(), time: S.optional() }).optional(),
  FastestLap: z.object({ rank: S.optional(), lap: S.optional(), Time: z.object({ time: S }).optional() }).optional(),
  Q1: S.optional(),
  Q2: S.optional(),
  Q3: S.optional(),
});
const RaceWithResults = RaceBase.extend({
  Results: z.array(ResultSchema).optional(),
  SprintResults: z.array(ResultSchema).optional(),
  QualifyingResults: z.array(ResultSchema).optional(),
});
const MR = <K extends string, T extends z.ZodType>(table: K, inner: T) =>
  z.object({ MRData: z.object({ total: S, limit: S, offset: S }).extend({ [table]: inner } as { [P in K]: T }) });

const RaceTableSchema = MR("RaceTable", z.object({ Races: z.array(RaceWithResults) }));
const DriverTableSchema = MR("DriverTable", z.object({ Drivers: z.array(DriverSchema) }));
const ConstructorTableSchema = MR("ConstructorTable", z.object({ Constructors: z.array(ConstructorSchema) }));
const SeasonTableSchema = MR("SeasonTable", z.object({ Seasons: z.array(z.object({ season: S })) }));
const StandingsTableSchema = MR(
  "StandingsTable",
  z.object({
    round: S.optional(),
    StandingsLists: z.array(
      z.object({
        season: S,
        round: S,
        DriverStandings: z
          .array(
            z.object({
              position: S.optional(),
              positionText: S.optional(),
              points: S,
              wins: S,
              Driver: DriverSchema,
              Constructors: z.array(ConstructorSchema),
            }),
          )
          .optional(),
        ConstructorStandings: z
          .array(
            z.object({ position: S.optional(), positionText: S.optional(), points: S, wins: S, Constructor: ConstructorSchema }),
          )
          .optional(),
      }),
    ),
  }),
);

export type JolpicaDriver = z.infer<typeof DriverSchema>;
export type JolpicaConstructor = z.infer<typeof ConstructorSchema>;
export type JolpicaCircuit = z.infer<typeof CircuitSchema>;
export type JolpicaRace = z.infer<typeof RaceBase>;
export type JolpicaResultRow = z.infer<typeof ResultSchema>;
export type ResultKind = "results" | "sprint" | "qualifying";

export interface JolpicaRoundResults {
  round: number;
  rows: JolpicaResultRow[];
}

export interface JolpicaStandingsSnapshot {
  season: number;
  round: number;
  drivers: { position: number | null; points: number; wins: number; driver: JolpicaDriver; constructors: JolpicaConstructor[] }[];
  constructors: { position: number | null; points: number; wins: number; constructor: JolpicaConstructor }[];
}

/** Ergast result row → contract RawResult (keeps positionText in `status` when not classified). */
export function toRawResult(r: JolpicaResultRow, kind: ResultKind): RawResult & { positionText: string | null; carNumber: number | null } {
  const isQuali = kind === "qualifying";
  return {
    driverExternalId: r.Driver.driverId,
    teamExternalId: r.Constructor.constructorId,
    position: toInt(r.position),
    positionText: r.positionText ?? r.position ?? null,
    grid: isQuali ? null : toInt(r.grid),
    status: r.status ?? (isQuali ? "Qualified" : ""),
    points: toFloat(r.points) ?? 0,
    laps: toInt(r.laps),
    timeMs: toInt(r.Time?.millis),
    fastestLapMs: isQuali ? bestOf([r.Q1, r.Q2, r.Q3]) : parseLapTime(r.FastestLap?.Time?.time),
    carNumber: toInt(r.number),
  };
}

export class JolpicaProvider implements MotorsportDataProvider {
  readonly id = JOLPICA_ID;
  readonly displayName = "Jolpica F1 API (Ergast-compatible)";
  readonly capabilities = { championships: ["F1"] as ChampionshipCode[], calendar: true, results: true, standings: true, drivers: true, teams: true };
  readonly licenceNote =
    "Free community API (Ergast successor), no key. Attribution to Jolpica/Ergast. Limits: 4 req/s burst, 500 req/h sustained.";

  private calls: number[] = [];
  requestCount = 0;

  constructor(private readonly base = env().JOLPICA_BASE_URL.replace(/\/$/, "")) {}

  private budget() {
    const now = Date.now();
    this.calls = this.calls.filter((t) => now - t < 3600_000);
    if (this.calls.length >= HOURLY_BUDGET) {
      throw new ProviderError(this.id, `hourly request budget (${HOURLY_BUDGET}) exhausted; retry later`, 429, true);
    }
    this.calls.push(now);
  }

  /** Cached, throttled, schema-validated GET. */
  private async get<T extends z.ZodType>(path: string, schema: T, ttl = 1800): Promise<z.infer<T>> {
    const url = `${this.base}/${path}`;
    return cached(`motorsport:jolpica:${path}`, ttl, async () => {
      this.budget();
      this.requestCount++;
      const raw = await fetchJson<unknown>(url, { provider: this.id, minIntervalMs: MIN_INTERVAL_MS, timeoutMs: 20_000 });
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        throw new ProviderError(this.id, `unexpected payload for ${path}: ${parsed.error.issues[0]?.message ?? "invalid"}`, undefined, false);
      }
      return parsed.data;
    });
  }

  async getRaces(year: number): Promise<JolpicaRace[]> {
    const d = await this.get(`${year}/races.json?limit=${PAGE}`, RaceTableSchema);
    return d.MRData.RaceTable.Races;
  }

  /** All rows of a per-race resource for a season, paginated and merged by round. */
  async getSeasonResults(year: number, kind: ResultKind): Promise<JolpicaRoundResults[]> {
    const byRound = new Map<number, JolpicaResultRow[]>();
    let offset = 0;
    let total = Infinity;
    while (offset < total) {
      const d = await this.get(`${year}/${kind}.json?limit=${PAGE}&offset=${offset}`, RaceTableSchema);
      total = Number(d.MRData.total);
      let rowsOnPage = 0;
      for (const race of d.MRData.RaceTable.Races) {
        const rows = (kind === "results" ? race.Results : kind === "sprint" ? race.SprintResults : race.QualifyingResults) ?? [];
        rowsOnPage += rows.length;
        const round = Number(race.round);
        byRound.set(round, [...(byRound.get(round) ?? []), ...rows]);
      }
      if (rowsOnPage === 0) break;
      offset += PAGE;
    }
    return [...byRound.entries()].sort((a, b) => a[0] - b[0]).map(([round, rows]) => ({ round, rows }));
  }

  async getStandingsSnapshot(year: number, round?: number): Promise<JolpicaStandingsSnapshot> {
    const prefix = round ? `${year}/${round}` : `${year}`;
    const [dd, cc] = await Promise.all([
      this.get(`${prefix}/driverStandings.json?limit=${PAGE}`, StandingsTableSchema, round ? 86400 : 1800),
      this.get(`${prefix}/constructorStandings.json?limit=${PAGE}`, StandingsTableSchema, round ? 86400 : 1800),
    ]);
    const dl = dd.MRData.StandingsTable.StandingsLists[0];
    const cl = cc.MRData.StandingsTable.StandingsLists[0];
    return {
      season: year,
      round: Number(dl?.round ?? cl?.round ?? round ?? 0),
      drivers: (dl?.DriverStandings ?? []).map((s) => ({
        position: toInt(s.position),
        points: toFloat(s.points) ?? 0,
        wins: toInt(s.wins) ?? 0,
        driver: s.Driver,
        constructors: s.Constructors,
      })),
      constructors: (cl?.ConstructorStandings ?? []).map((s) => ({
        position: toInt(s.position),
        points: toFloat(s.points) ?? 0,
        wins: toInt(s.wins) ?? 0,
        constructor: s.Constructor,
      })),
    };
  }

  async getDriverSeasonYears(driverId: string): Promise<number[]> {
    const d = await this.get(`drivers/${encodeURIComponent(driverId)}/seasons.json?limit=${PAGE}`, SeasonTableSchema, 86400);
    return d.MRData.SeasonTable.Seasons.map((s) => Number(s.season)).filter(Number.isFinite);
  }

  async getConstructorDrivers(year: number, constructorId: string): Promise<JolpicaDriver[]> {
    const d = await this.get(`${year}/constructors/${encodeURIComponent(constructorId)}/drivers.json?limit=${PAGE}`, DriverTableSchema);
    return d.MRData.DriverTable.Drivers;
  }

  async getConstructors(year: number): Promise<JolpicaConstructor[]> {
    const d = await this.get(`${year}/constructors.json?limit=${PAGE}`, ConstructorTableSchema);
    return d.MRData.ConstructorTable.Constructors;
  }

  // ── MotorsportDataProvider contract ──
  private assertF1(c: ChampionshipCode) {
    if (c !== "F1") throw new ProviderError(this.id, `championship ${c} not supported`, undefined, false);
  }

  async getSeasonDrivers(championship: ChampionshipCode, year: number): Promise<RawDriver[]> {
    this.assertF1(championship);
    const results = await this.getSeasonResults(year, "results");
    const seen = new Map<string, RawDriver>();
    for (const r of results.flatMap((x) => x.rows)) {
      seen.set(r.Driver.driverId, {
        externalId: r.Driver.driverId,
        firstName: r.Driver.givenName,
        lastName: r.Driver.familyName,
        code: r.Driver.code ?? null,
        nationality: r.Driver.nationality ?? null,
        dateOfBirth: r.Driver.dateOfBirth ?? null,
        carNumber: toInt(r.number),
        teamExternalId: r.Constructor.constructorId,
      });
    }
    return [...seen.values()];
  }

  async getSeasonTeams(championship: ChampionshipCode, year: number): Promise<RawTeam[]> {
    this.assertF1(championship);
    return (await this.getConstructors(year)).map((c) => ({ externalId: c.constructorId, name: c.name, nationality: c.nationality ?? null }));
  }

  async getCalendar(championship: ChampionshipCode, year: number): Promise<RawMeeting[]> {
    this.assertF1(championship);
    return (await this.getRaces(year)).map((r) => {
      const sessions = sessionsFromSchedule(r);
      const w = meetingWindow(sessions);
      return {
        externalId: `${r.season}-${r.round}`,
        round: Number(r.round),
        name: r.raceName,
        country: r.Circuit.Location.country ?? null,
        startDate: w.startDate,
        endDate: w.endDate,
        circuit: {
          externalId: r.Circuit.circuitId,
          name: r.Circuit.circuitName,
          locality: r.Circuit.Location.locality ?? null,
          country: r.Circuit.Location.country ?? null,
          latitude: toFloat(r.Circuit.Location.lat),
          longitude: toFloat(r.Circuit.Location.long),
        },
        sessions: sessions.map((s) => ({ externalId: `${r.season}-${r.round}-${s.type}`, type: s.type, name: s.name, startsAt: s.startsAt })),
      };
    });
  }

  async getRaceResults(championship: ChampionshipCode, year: number, round: number): Promise<RawResult[]> {
    this.assertF1(championship);
    const all = await this.getSeasonResults(year, "results");
    return (all.find((x) => x.round === round)?.rows ?? []).map((r) => toRawResult(r, "results"));
  }

  async getDriverStandings(championship: ChampionshipCode, year: number): Promise<{ afterRound: number; rows: RawStanding[] }> {
    this.assertF1(championship);
    const s = await this.getStandingsSnapshot(year);
    return {
      afterRound: s.round,
      rows: s.drivers.map((d, i) => ({ position: d.position ?? i + 1, points: d.points, wins: d.wins, driverExternalId: d.driver.driverId })),
    };
  }

  async getTeamStandings(championship: ChampionshipCode, year: number): Promise<{ afterRound: number; rows: RawStanding[] }> {
    this.assertF1(championship);
    const s = await this.getStandingsSnapshot(year);
    return {
      afterRound: s.round,
      rows: s.constructors.map((c, i) => ({ position: c.position ?? i + 1, points: c.points, wins: c.wins, teamExternalId: c.constructor.constructorId })),
    };
  }
}
