import "server-only";
import type { ChampionshipCode } from "@/contracts/common";
import type { CareerSeason, DriverProfile, DriverSummary } from "@/contracts/motorsport";
import { db } from "@/server/db";
import { computeSeasonStats, type SeasonStats } from "../lib/stats";
import { driverSummaryOf, entryInclude, groupBy, resultInclude, resultRowOf, teamOfEntry, type EntryRow } from "./mappers";
import { getCurrentSeason } from "./seasons";

/** Drivers entered in a championship season (default: F1, current season). Ordered by latest standings, then name. */
export async function listDrivers(opts: { championship?: ChampionshipCode; season?: number } = {}): Promise<DriverSummary[]> {
  const championship = opts.championship ?? "F1";
  const season = opts.season ?? (await getCurrentSeason(championship));
  const entries = await db.driverSeasonEntry.findMany({
    where: { season: { year: season, championship: { code: championship } }, isReserve: false },
    include: { ...entryInclude, driver: true },
  });
  const byDriver = groupBy(entries, (e) => e.driverId);
  const seasonId = entries[0]?.seasonId;
  const order = new Map<string, number>();
  if (seasonId) {
    const max = await db.standing.aggregate({ where: { seasonId, kind: "DRIVER" }, _max: { afterRound: true } });
    if (max._max.afterRound != null) {
      const st = await db.standing.findMany({
        where: { seasonId, kind: "DRIVER", afterRound: max._max.afterRound },
        select: { driverId: true, position: true },
      });
      for (const s of st) if (s.driverId) order.set(s.driverId, s.position);
    }
  }
  return [...byDriver.values()]
    .map((list) => ({ s: driverSummaryOf(list[0]!.driver, list), pos: order.get(list[0]!.driverId) ?? 999 }))
    .sort((a, b) => a.pos - b.pos || (a.s.carNumber ?? 999) - (b.s.carNumber ?? 999) || a.s.lastName.localeCompare(b.s.lastName))
    .map((x) => x.s);
}

export interface DriverProfileView extends DriverProfile {
  /** Jolpica only provides a Wikipedia link; we link out instead of writing a biography. */
  wikipediaUrl: string | null;
  /** Aggregated from real results of the driver's latest season (null when no results feed, e.g. F2/F3). */
  seasonStats: (SeasonStats & { season: number; championship: ChampionshipCode }) | null;
  /** slugs of teams in `career` that are development fixtures (UI badges those rows) */
  fixtureTeamSlugs: string[];
}

export async function getDriverProfile(slug: string): Promise<DriverProfileView | null> {
  const driver = await db.driver.findUnique({ where: { slug }, include: { seasonEntries: { include: entryInclude } } });
  if (!driver) return null;
  const entries = driver.seasonEntries as EntryRow[];
  const summary = driverSummaryOf(driver, entries);

  // final (latest snapshot) standing per season
  const standings = await db.standing.findMany({
    where: { driverId: driver.id, kind: "DRIVER" },
    orderBy: { afterRound: "desc" },
    select: { seasonId: true, position: true, points: true, wins: true },
  });
  const finalBySeason = new Map<string, (typeof standings)[number]>();
  for (const s of standings) if (!finalBySeason.has(s.seasonId)) finalBySeason.set(s.seasonId, s);

  const career: CareerSeason[] = [...entries]
    .sort(
      (a, b) =>
        b.season.year - a.season.year ||
        (b.endDate?.getTime() ?? b.startDate?.getTime() ?? 0) - (a.endDate?.getTime() ?? a.startDate?.getTime() ?? 0),
    )
    .map((e) => {
      const st = finalBySeason.get(e.seasonId);
      return {
        year: e.season.year,
        championship: e.season.championship.code,
        team: teamOfEntry(e),
        carNumber: e.carNumber,
        position: st?.position || null,
        points: st?.points ?? null,
        wins: st?.wins ?? 0,
      };
    });

  const results = await db.sessionResult.findMany({
    where: { driverId: driver.id, session: { type: { in: ["RACE", "SPRINT"] } } },
    include: resultInclude,
    orderBy: { session: { startsAt: "desc" } },
    take: 12,
  });
  const entriesByDriver = new Map([[driver.id, entries]]);
  const recentResults = results.map((r) => resultRowOf(r, entriesByDriver, true));

  let seasonStats: DriverProfileView["seasonStats"] = null;
  const latestSeason = entries.reduce<EntryRow | null>((a, e) => (!a || e.season.year > a.season.year ? e : a), null);
  if (latestSeason) {
    const rows = await db.sessionResult.findMany({
      where: { driverId: driver.id, session: { meeting: { seasonId: latestSeason.seasonId } } },
      select: { position: true, status: true, points: true, session: { select: { type: true } } },
    });
    if (rows.length) {
      seasonStats = {
        season: latestSeason.season.year,
        championship: latestSeason.season.championship.code,
        ...computeSeasonStats(rows.map((r) => ({ sessionType: r.session.type, position: r.position, status: r.status, points: r.points }))),
      };
    }
  }

  const socials = (driver.socials && typeof driver.socials === "object" && !Array.isArray(driver.socials) ? driver.socials : {}) as Record<
    string,
    unknown
  >;
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  const s = { x: str(socials.x), instagram: str(socials.instagram), website: str(socials.website) };
  return {
    ...summary,
    dateOfBirth: driver.dateOfBirth ? driver.dateOfBirth.toISOString().slice(0, 10) : null,
    biography: driver.biography,
    socials: s.x || s.instagram || s.website ? s : null,
    wikipediaUrl: str(socials.wikipedia) ?? null,
    career,
    recentResults,
    fixtureTeamSlugs: [...new Set(entries.filter((e) => e.teamEntry.team.isFixture).map((e) => e.teamEntry.team.slug))],
    seasonStats,
  };
}
