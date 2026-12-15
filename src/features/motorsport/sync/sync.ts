import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import type { SessionType, StandingKind } from "@/generated/prisma/enums";
import { db as defaultDb } from "@/server/db";
import { logger } from "@/server/logger";
import { meetingWindow, sessionStatusFor, sessionsFromSchedule } from "../lib/calendar";
import { deriveStints, type Appearance } from "../lib/entries";
import { nationalityToIso3 } from "../lib/nationality";
import { mapResultStatus, toFloat } from "../lib/parse";
import { driverSlug, idToSlug, meetingSlug, uniqueSlug } from "../lib/slug";
import { teamColorFor } from "../lib/team-colors";
import {
  JOLPICA_ID,
  JolpicaProvider,
  toRawResult,
  type JolpicaCircuit,
  type JolpicaConstructor,
  type JolpicaDriver,
  type JolpicaRoundResults,
  type ResultKind,
} from "../providers/jolpica";
import { OpenF1ReferenceProvider, type OpenF1DriverRef, type OpenF1Meeting } from "../providers/openf1-reference";
import { RefResolver, SlugSet } from "./refs";

export interface SyncReport {
  provider: string;
  seasons: number[];
  startedAt: string;
  finishedAt: string;
  requests: number;
  /** rows written (created or updated) per entity */
  counts: Record<string, number>;
  errors: string[];
}

export interface MotorsportSyncOptions {
  /** F1 seasons to fully sync (calendar, sessions, results, per-round standings). Default: last + current year. */
  seasons?: number[];
  /** also sync career history (final standings + entries) for drivers of those seasons. Default true. */
  history?: boolean;
  /** re-fetch every per-round standings snapshot (default: only the latest two rounds are refreshed). */
  full?: boolean;
  db?: PrismaClient;
}

const RESULT_SESSION: Record<ResultKind, SessionType> = { results: "RACE", sprint: "SPRINT", qualifying: "QUALIFYING" };

class SyncContext {
  readonly refs: RefResolver;
  readonly counts: Record<string, number> = {};
  readonly errors: string[] = [];
  driverSlugs!: SlugSet;
  teamSlugs!: SlugSet;
  circuitSlugs!: SlugSet;
  meetingSlugs!: SlugSet;
  championshipId!: string;
  private touchedDrivers = new Set<string>();
  private touchedTeams = new Set<string>();
  private touchedCircuits = new Set<string>();
  private seasonIds = new Map<number, string>();
  /** Jolpica driverIds that appear in fully-synced seasons (drives the history step). */
  readonly seasonDriverIds = new Set<string>();
  full = false;

  constructor(
    readonly db: PrismaClient,
    readonly jol: JolpicaProvider,
    readonly of1: OpenF1ReferenceProvider,
    readonly now: Date,
  ) {
    this.refs = new RefResolver(db, JOLPICA_ID);
  }

  bump(k: string, n = 1) {
    this.counts[k] = (this.counts[k] ?? 0) + n;
  }

  async init() {
    await this.refs.load();
    const [d, t, c, m] = await Promise.all([
      this.db.driver.findMany({ select: { slug: true } }),
      this.db.team.findMany({ select: { slug: true } }),
      this.db.circuit.findMany({ select: { slug: true } }),
      this.db.meeting.findMany({ select: { slug: true } }),
    ]);
    this.driverSlugs = new SlugSet(d.map((x) => x.slug));
    this.teamSlugs = new SlugSet(t.map((x) => x.slug));
    this.circuitSlugs = new SlugSet(c.map((x) => x.slug));
    this.meetingSlugs = new SlugSet(m.map((x) => x.slug));
    // Championship reference rows (also seeded by prisma/seed.ts) — upsert keeps sync self-sufficient.
    const champ = await this.db.championship.upsert({
      where: { code: "F1" },
      update: {},
      create: { code: "F1", name: "FIA Formula One World Championship", shortName: "Formula 1" },
    });
    this.championshipId = champ.id;
  }

  async season(year: number): Promise<string> {
    const hit = this.seasonIds.get(year);
    if (hit) return hit;
    const s = await this.db.season.upsert({
      where: { championshipId_year: { championshipId: this.championshipId, year } },
      update: {},
      create: { championshipId: this.championshipId, year },
    });
    await this.refs.link("SEASON", String(year), s.id);
    this.seasonIds.set(year, s.id);
    return s.id;
  }

  async team(c: JolpicaConstructor, updateName: boolean): Promise<string> {
    const known = this.refs.get("TEAM", c.constructorId);
    if (known && (this.touchedTeams.has(known) || !updateName)) return known;
    const data = { name: c.name, source: JOLPICA_ID, fetchedAt: this.now, isFixture: false };
    let id = known;
    if (id) {
      await this.db.team.update({ where: { id }, data });
    } else {
      const base = idToSlug(c.constructorId);
      const existing = await this.db.team.findUnique({ where: { slug: base } });
      if (existing && !existing.isFixture) {
        id = (await this.db.team.update({ where: { id: existing.id }, data })).id;
      } else {
        const slug = uniqueSlug(base, this.teamSlugs.has, "f1");
        id = (await this.db.team.create({ data: { ...data, slug } })).id;
        this.teamSlugs.add(slug);
      }
      await this.refs.link("TEAM", c.constructorId, id);
    }
    this.touchedTeams.add(id);
    this.bump("teams");
    return id;
  }

  async teamEntry(teamId: string, seasonId: string, entryName: string, colors: { primary: string; secondary: string | null }) {
    const e = await this.db.teamSeasonEntry.upsert({
      where: { teamId_seasonId: { teamId, seasonId } },
      update: { entryName, primaryColor: colors.primary, secondaryColor: colors.secondary },
      create: { teamId, seasonId, entryName, primaryColor: colors.primary, secondaryColor: colors.secondary },
    });
    this.bump("teamSeasonEntries");
    return e.id;
  }

  async driver(d: JolpicaDriver, opts: { update: boolean; imageUrl?: string | null }): Promise<string> {
    const known = this.refs.get("DRIVER", d.driverId);
    if (known && !opts.imageUrl && (this.touchedDrivers.has(known) || !opts.update)) return known;
    const dob = d.dateOfBirth ? new Date(`${d.dateOfBirth}T00:00:00Z`) : null;
    const base = {
      firstName: d.givenName,
      lastName: d.familyName,
      code: d.code ?? null,
      nationality: nationalityToIso3(d.nationality),
      dateOfBirth: dob,
      source: JOLPICA_ID,
      fetchedAt: this.now,
      isFixture: false,
      ...(opts.imageUrl ? { imageUrl: opts.imageUrl } : {}),
    };
    const mergeSocials = (prev: unknown) => ({
      ...(prev && typeof prev === "object" && !Array.isArray(prev) ? (prev as Record<string, unknown>) : {}),
      ...(d.url ? { wikipedia: d.url.replace(/^http:/, "https:") } : {}),
    });
    let id = known;
    if (id) {
      const prev = await this.db.driver.findUnique({ where: { id }, select: { socials: true } });
      await this.db.driver.update({ where: { id }, data: { ...base, socials: mergeSocials(prev?.socials) } });
    } else {
      const slugBase = driverSlug(d.givenName, d.familyName);
      const existing = await this.db.driver.findUnique({ where: { slug: slugBase } });
      const samePerson =
        existing && (!existing.dateOfBirth || !dob || existing.dateOfBirth.getTime() === dob.getTime());
      if (existing && samePerson) {
        // e.g. a driver first created by the F2/F3 fixture seed: adopt it, real data now overrides.
        id = (await this.db.driver.update({ where: { id: existing.id }, data: { ...base, socials: mergeSocials(existing.socials) } })).id;
      } else {
        const slug = uniqueSlug(slugBase, this.driverSlugs.has, dob?.getUTCFullYear());
        id = (await this.db.driver.create({ data: { ...base, slug, socials: mergeSocials(null) } })).id;
        this.driverSlugs.add(slug);
      }
      await this.refs.link("DRIVER", d.driverId, id);
    }
    this.touchedDrivers.add(id);
    this.bump("drivers");
    return id;
  }

  async circuit(c: JolpicaCircuit): Promise<string> {
    const known = this.refs.get("CIRCUIT", c.circuitId);
    if (known && this.touchedCircuits.has(known)) return known;
    const data = {
      name: c.circuitName,
      locality: c.Location.locality ?? null,
      country: c.Location.country ?? null,
      latitude: toFloat(c.Location.lat),
      longitude: toFloat(c.Location.long),
      source: JOLPICA_ID,
      isFixture: false,
    };
    let id = known;
    if (id) {
      await this.db.circuit.update({ where: { id }, data });
    } else {
      const base = idToSlug(c.circuitId);
      const existing = await this.db.circuit.findUnique({ where: { slug: base } });
      if (existing) {
        id = (await this.db.circuit.update({ where: { id: existing.id }, data })).id;
      } else {
        const slug = uniqueSlug(base, this.circuitSlugs.has);
        id = (await this.db.circuit.create({ data: { ...data, slug } })).id;
        this.circuitSlugs.add(slug);
      }
      await this.refs.link("CIRCUIT", c.circuitId, id);
    }
    this.touchedCircuits.add(id);
    this.bump("circuits");
    return id;
  }
}

async function markProviderSync(db: PrismaClient, provider: string, job: string, ok: boolean, items: number, error?: string) {
  const now = new Date();
  await db.providerSync.upsert({
    where: { provider_job: { provider, job } },
    update: { lastRunAt: now, ...(ok ? { lastOkAt: now, lastError: null } : { lastError: error ?? "failed" }), itemsLastRun: items },
    create: { provider, job, lastRunAt: now, lastOkAt: ok ? now : null, lastError: ok ? null : (error ?? "failed"), itemsLastRun: items },
  });
}

function matchOfficialName(meetings: OpenF1Meeting[], startIso: string): string | null {
  const t = Date.parse(startIso);
  const m = meetings.find((x) => !x.is_cancelled && Math.abs(Date.parse(x.date_start) - t) < 2.5 * 86400_000);
  return m?.meeting_official_name ?? null;
}

async function syncSeason(ctx: SyncContext, year: number): Promise<{ hasData: boolean; rows: number }> {
  const { db, jol, now } = ctx;
  const races = await jol.getRaces(year);
  if (!races.length) return { hasData: false, rows: 0 };
  const seasonId = await ctx.season(year);
  const before = Object.values(ctx.counts).reduce((a, b) => a + b, 0);

  const started = races.some((r) => Date.parse(`${r.date}T00:00:00Z`) <= now.getTime());
  const empty: JolpicaRoundResults[] = [];
  const [raceRes, sprintRes, qualiRes] = started
    ? await Promise.all([
        jol.getSeasonResults(year, "results"),
        jol.getSeasonResults(year, "sprint"),
        jol.getSeasonResults(year, "qualifying"),
      ])
    : [empty, empty, empty];

  // OpenF1 enrichment (headshots + team colours) — best effort.
  let of1Drivers: OpenF1DriverRef[] = [];
  let of1Meetings: OpenF1Meeting[] = [];
  try {
    [of1Drivers, of1Meetings] = await Promise.all([ctx.of1.getSeasonDrivers("F1", year), ctx.of1.getMeetings(year)]);
    ctx.bump("openf1Lookups");
  } catch (e) {
    ctx.errors.push(`openf1 ${year}: ${e instanceof Error ? e.message : String(e)}`);
  }
  const of1ByCode = new Map(of1Drivers.filter((d) => d.code).map((d) => [d.code!, d]));

  // ── constructors & colours ──
  const constructors = new Map<string, JolpicaConstructor>();
  for (const r of [...raceRes, ...sprintRes, ...qualiRes].flatMap((x) => x.rows)) constructors.set(r.Constructor.constructorId, r.Constructor);
  if (!constructors.size) for (const c of await jol.getConstructors(year)) constructors.set(c.constructorId, c);

  const lastRoundRows = [...raceRes].reverse().find((x) => x.rows.length)?.rows ?? [];
  const colourByConstructor = new Map<string, string>();
  for (const r of lastRoundRows) {
    const ref = r.Driver.code ? of1ByCode.get(r.Driver.code) : undefined;
    if (ref?.teamColour && !colourByConstructor.has(r.Constructor.constructorId)) colourByConstructor.set(r.Constructor.constructorId, ref.teamColour);
  }

  const teamEntryIds = new Map<string, string>();
  const teamIds = new Map<string, string>();
  for (const c of constructors.values()) {
    const teamId = await ctx.team(c, true);
    teamIds.set(c.constructorId, teamId);
    teamEntryIds.set(c.constructorId, await ctx.teamEntry(teamId, seasonId, c.name, teamColorFor(c.constructorId, colourByConstructor.get(c.constructorId))));
  }

  // ── calendar: circuits, meetings, sessions ──
  const meetingByRound = new Map<number, { id: string; startDate: string; endDate: string; sessions: Map<SessionType, string> }>();
  const roundsWithResults = new Map<SessionType, Set<number>>([
    ["RACE", new Set(raceRes.filter((x) => x.rows.length).map((x) => x.round))],
    ["SPRINT", new Set(sprintRes.filter((x) => x.rows.length).map((x) => x.round))],
    ["QUALIFYING", new Set(qualiRes.filter((x) => x.rows.length).map((x) => x.round))],
  ]);
  for (const race of races) {
    const round = Number(race.round);
    const circuitId = await ctx.circuit(race.Circuit);
    const planned = sessionsFromSchedule(race);
    const w = meetingWindow(planned);
    const ext = `${year}-${round}`;
    const data = {
      seasonId,
      circuitId,
      round,
      name: race.raceName,
      officialName: matchOfficialName(of1Meetings, w.startDate),
      country: race.Circuit.Location.country ?? null,
      startDate: new Date(w.startDate),
      endDate: new Date(w.endDate),
      isFixture: false,
      source: JOLPICA_ID,
      fetchedAt: now,
    };
    let meetingId = ctx.refs.get("MEETING", ext);
    if (!meetingId) {
      const existing = await db.meeting.findUnique({ where: { seasonId_round: { seasonId, round } } });
      meetingId = existing?.id ?? null;
    }
    if (meetingId) {
      await db.meeting.update({ where: { id: meetingId }, data });
    } else {
      const slug = uniqueSlug(meetingSlug("F1", year, race.raceName), ctx.meetingSlugs.has, `r${round}`);
      meetingId = (await db.meeting.create({ data: { ...data, slug } })).id;
      ctx.meetingSlugs.add(slug);
    }
    await ctx.refs.link("MEETING", ext, meetingId);
    ctx.bump("meetings");

    const sessionIds = new Map<SessionType, string>();
    for (const s of planned) {
      const hasResults = roundsWithResults.get(s.type)?.has(round) ?? false;
      const row = await db.session.upsert({
        where: { meetingId_type_name: { meetingId, type: s.type, name: s.name } },
        update: { startsAt: new Date(s.startsAt), status: sessionStatusFor(s.startsAt, s.type, hasResults, now), source: JOLPICA_ID, fetchedAt: now },
        create: {
          meetingId,
          type: s.type,
          name: s.name,
          startsAt: new Date(s.startsAt),
          status: sessionStatusFor(s.startsAt, s.type, hasResults, now),
          source: JOLPICA_ID,
          fetchedAt: now,
        },
      });
      sessionIds.set(s.type, row.id);
      ctx.bump("sessions");
    }
    // schedule changed (e.g. sprint dropped): remove stale sessions that carry no results
    await db.session.deleteMany({
      where: { meetingId, id: { notIn: [...sessionIds.values()] }, results: { none: {} } },
    });
    meetingByRound.set(round, { id: meetingId, startDate: w.startDate, endDate: w.endDate, sessions: sessionIds });
  }

  // ── drivers & season entries (stints) ──
  const latestCodes = new Set(lastRoundRows.map((r) => r.Driver.driverId));
  const appearances: Appearance[] = [];
  const driverIds = new Map<string, string>();
  for (const { round, rows } of [...raceRes, ...sprintRes, ...qualiRes]) {
    const m = meetingByRound.get(round);
    for (const r of rows) {
      if (!driverIds.has(r.Driver.driverId)) {
        const ref = r.Driver.code ? of1ByCode.get(r.Driver.code) : undefined;
        // Only trust the OpenF1 headshot when the acronym belongs to someone racing at season end.
        const imageUrl = ref && latestCodes.has(r.Driver.driverId) ? ref.imageUrl : null;
        driverIds.set(r.Driver.driverId, await ctx.driver(r.Driver, { update: true, imageUrl }));
        ctx.seasonDriverIds.add(r.Driver.driverId);
      }
      if (m) {
        appearances.push({
          driverId: r.Driver.driverId,
          teamId: r.Constructor.constructorId,
          round,
          date: m.startDate,
          endDate: m.endDate,
          carNumber: r.number ? Number(r.number) : null,
        });
      }
    }
  }
  if (!appearances.length) {
    // Pre-season: no results yet → line-ups from constructor/driver lists (no dates, no numbers guessed).
    for (const c of constructors.values()) {
      for (const d of await jol.getConstructorDrivers(year, c.constructorId)) {
        const driverId = await ctx.driver(d, { update: true });
        await upsertDriverEntry(ctx, driverId, seasonId, teamEntryIds.get(c.constructorId)!, {
          carNumber: d.permanentNumber ? Number(d.permanentNumber) : null,
          startDate: null,
          endDate: null,
        });
      }
    }
  }
  for (const st of deriveStints(appearances)) {
    const driverId = driverIds.get(st.driverId)!;
    const teamEntryId = teamEntryIds.get(st.teamId);
    if (!teamEntryId) continue;
    await upsertDriverEntry(ctx, driverId, seasonId, teamEntryId, {
      carNumber: st.carNumber,
      startDate: new Date(st.startDate),
      endDate: new Date(st.endDate),
    });
  }

  // ── results ──
  for (const [kind, list] of [["results", raceRes], ["sprint", sprintRes], ["qualifying", qualiRes]] as const) {
    const type = RESULT_SESSION[kind];
    for (const { round, rows } of list) {
      if (!rows.length) continue;
      const sessionId = meetingByRound.get(round)?.sessions.get(type);
      if (!sessionId) {
        ctx.errors.push(`${year} r${round}: ${type} results without a scheduled session — skipped`);
        continue;
      }
      const raw = rows.map((r) => toRawResult(r, kind));
      const winnerMs = raw.find((r) => r.position === 1)?.timeMs ?? null;
      const ops = raw.map((r) => {
        const driverId = driverIds.get(r.driverExternalId)!;
        const status = kind === "qualifying" ? "CLASSIFIED" : mapResultStatus(r.positionText, r.status);
        const data = {
          position: r.position,
          gridPosition: r.grid ?? null,
          status,
          points: r.points,
          laps: r.laps ?? null,
          timeMs: r.timeMs ?? null,
          gapMs: r.timeMs != null && winnerMs != null && r.position !== 1 ? r.timeMs - winnerMs : null,
          bestLapMs: r.fastestLapMs ?? null,
          source: JOLPICA_ID,
          fetchedAt: now,
        } as const;
        return db.sessionResult.upsert({
          where: { sessionId_driverId: { sessionId, driverId } },
          update: data,
          create: { ...data, sessionId, driverId },
        });
      });
      await db.$transaction(ops);
      await db.sessionResult.deleteMany({ where: { sessionId, driverId: { notIn: raw.map((r) => driverIds.get(r.driverExternalId)!) } } });
      ctx.bump("sessionResults", ops.length);
    }
  }

  // ── standings (per-round snapshots) ──
  const lastRound = Math.max(0, ...raceRes.filter((x) => x.rows.length).map((x) => x.round));
  for (let round = 1; round <= lastRound; round++) {
    if (!ctx.full && round < lastRound - 1) {
      const have = await db.standing.count({ where: { seasonId, kind: "DRIVER", afterRound: round } });
      if (have > 0) continue;
    }
    const snap = await jol.getStandingsSnapshot(year, round);
    const driverRows = [];
    for (const [i, s] of snap.drivers.entries()) {
      driverRows.push({
        seasonId,
        kind: "DRIVER" as StandingKind,
        afterRound: round,
        driverId: driverIds.get(s.driver.driverId) ?? (await ctx.driver(s.driver, { update: false })),
        teamId: s.constructors.length ? await ctx.team(s.constructors[s.constructors.length - 1]!, false) : null,
        position: s.position ?? i + 1,
        points: s.points,
        wins: s.wins,
        source: JOLPICA_ID,
        fetchedAt: now,
      });
    }
    const teamRows = [];
    for (const [i, s] of snap.constructors.entries()) {
      teamRows.push({
        seasonId,
        kind: "TEAM" as StandingKind,
        afterRound: round,
        driverId: null,
        teamId: teamIds.get(s.constructor.constructorId) ?? (await ctx.team(s.constructor, false)),
        position: s.position ?? i + 1,
        points: s.points,
        wins: s.wins,
        source: JOLPICA_ID,
        fetchedAt: now,
      });
    }
    await db.$transaction([
      db.standing.deleteMany({ where: { seasonId, afterRound: round } }),
      db.standing.createMany({ data: [...driverRows, ...teamRows] }),
    ]);
    ctx.bump("standings", driverRows.length + teamRows.length);
  }

  const after = Object.values(ctx.counts).reduce((a, b) => a + b, 0);
  return { hasData: true, rows: after - before };
}

async function upsertDriverEntry(
  ctx: SyncContext,
  driverId: string,
  seasonId: string,
  teamEntryId: string,
  data: { carNumber: number | null; startDate: Date | null; endDate: Date | null },
) {
  await ctx.db.driverSeasonEntry.upsert({
    where: { driverId_seasonId_teamEntryId: { driverId, seasonId, teamEntryId } },
    update: data,
    create: { driverId, seasonId, teamEntryId, ...data },
  });
  ctx.bump("driverSeasonEntries");
}

/**
 * Career history for drivers of the synced seasons: their earlier seasons' final standings,
 * teams and season entries. These seasons are PARTIAL (only rows for our drivers/teams) and are
 * therefore not marked `season:<year>` in ProviderSync — standings pages won't present them as full tables.
 */
async function syncHistory(ctx: SyncContext, exclude: Set<number>) {
  const { db, jol, now } = ctx;
  const years = new Set<number>();
  for (const id of ctx.seasonDriverIds) for (const y of await jol.getDriverSeasonYears(id)) if (!exclude.has(y)) years.add(y);
  let rows = 0;
  for (const year of [...years].sort((a, b) => a - b)) {
    const snap = await jol.getStandingsSnapshot(year);
    const ours = snap.drivers.filter((d) => ctx.seasonDriverIds.has(d.driver.driverId));
    if (!ours.length) continue;
    const seasonId = await ctx.season(year);
    const teamIds = new Map<string, string>();
    const driverRows = [];
    for (const s of ours) {
      const driverId = await ctx.driver(s.driver, { update: false });
      for (const c of s.constructors) {
        const teamId = await ctx.team(c, false);
        teamIds.set(c.constructorId, teamId);
        const teamEntryId = await ctx.teamEntry(teamId, seasonId, c.name, teamColorFor(c.constructorId));
        const existing = await db.driverSeasonEntry.findUnique({
          where: { driverId_seasonId_teamEntryId: { driverId, seasonId, teamEntryId } },
        });
        if (!existing) {
          await db.driverSeasonEntry.create({ data: { driverId, seasonId, teamEntryId, carNumber: null } });
          ctx.bump("driverSeasonEntries");
        }
      }
      driverRows.push({
        seasonId,
        kind: "DRIVER" as StandingKind,
        afterRound: snap.round,
        driverId,
        teamId: s.constructors.length ? teamIds.get(s.constructors[s.constructors.length - 1]!.constructorId)! : null,
        position: s.position ?? 0,
        points: s.points,
        wins: s.wins,
        source: JOLPICA_ID,
        fetchedAt: now,
      });
    }
    const teamRows = snap.constructors
      .filter((c) => teamIds.has(c.constructor.constructorId))
      .map((c) => ({
        seasonId,
        kind: "TEAM" as StandingKind,
        afterRound: snap.round,
        driverId: null,
        teamId: teamIds.get(c.constructor.constructorId)!,
        position: c.position ?? 0,
        points: c.points,
        wins: c.wins,
        source: JOLPICA_ID,
        fetchedAt: now,
      }));
    await db.$transaction([
      db.standing.deleteMany({
        where: {
          seasonId,
          afterRound: snap.round,
          OR: [{ driverId: { in: driverRows.map((r) => r.driverId) } }, { kind: "TEAM", teamId: { in: [...teamIds.values()] } }],
        },
      }),
      db.standing.createMany({ data: [...driverRows, ...teamRows] }),
    ]);
    rows += driverRows.length + teamRows.length;
    ctx.bump("standings", driverRows.length + teamRows.length);
  }
  return { years: years.size, rows };
}

/**
 * Idempotent F1 reference sync from Jolpica (+ OpenF1 headshots/colours).
 * Safe to re-run: every write is an upsert keyed by ExternalRef or a natural unique key.
 */
export async function runMotorsportSync(opts: MotorsportSyncOptions = {}): Promise<SyncReport> {
  const db = opts.db ?? defaultDb;
  const now = new Date();
  const startedAt = now.toISOString();
  const thisYear = now.getUTCFullYear();
  const seasons = [...new Set(opts.seasons ?? [thisYear - 1, thisYear])].sort((a, b) => a - b);
  const jol = new JolpicaProvider();
  const ctx = new SyncContext(db, jol, new OpenF1ReferenceProvider(), now);
  ctx.full = opts.full ?? false;
  await ctx.init();

  const synced = new Set<number>();
  for (const year of seasons) {
    try {
      const r = await syncSeason(ctx, year);
      if (r.hasData) synced.add(year);
      await markProviderSync(db, JOLPICA_ID, `season:${year}`, r.hasData, r.rows, r.hasData ? undefined : "no calendar published");
      logger.info("motorsport sync season", { year, rows: r.rows, requests: jol.requestCount });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      ctx.errors.push(`season ${year}: ${msg}`);
      await markProviderSync(db, JOLPICA_ID, `season:${year}`, false, 0, msg);
      logger.error("motorsport sync season failed", { year, err: msg });
    }
  }

  // Next season's calendar, if already published (lets getCurrentWeekend point at it after the finale).
  const next = Math.max(...seasons) + 1;
  if (!opts.seasons && next <= thisYear + 1) {
    try {
      const r = await syncSeason(ctx, next);
      if (r.hasData) await markProviderSync(db, JOLPICA_ID, `calendar:${next}`, true, r.rows);
    } catch (e) {
      ctx.errors.push(`calendar ${next}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (opts.history !== false && ctx.seasonDriverIds.size) {
    try {
      const h = await syncHistory(ctx, synced);
      await markProviderSync(db, JOLPICA_ID, "history", true, h.rows);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      ctx.errors.push(`history: ${msg}`);
      await markProviderSync(db, JOLPICA_ID, "history", false, 0, msg);
    }
  }

  const total = Object.values(ctx.counts).reduce((a, b) => a + b, 0);
  await markProviderSync(db, JOLPICA_ID, "motorsport-sync", ctx.errors.length === 0, total, ctx.errors.slice(0, 5).join(" | ") || undefined);
  return {
    provider: JOLPICA_ID,
    seasons: [...synced],
    startedAt,
    finishedAt: new Date().toISOString(),
    requests: jol.requestCount,
    counts: ctx.counts,
    errors: ctx.errors,
  };
}
