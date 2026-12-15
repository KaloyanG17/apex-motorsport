import "server-only";
import type { ChampionshipCode } from "@/contracts/common";
import type { StandingsTable } from "@/contracts/motorsport";
import { db } from "@/server/db";
import { provenanceOf } from "./mappers";

/**
 * Current season = latest season (with meetings) whose first meeting has started; if none has
 * started yet, the latest season with meetings; else the calendar year.
 */
export async function getCurrentSeason(championship: ChampionshipCode): Promise<number> {
  const now = new Date();
  const seasons = await db.season.findMany({
    where: { championship: { code: championship }, meetings: { some: {} } },
    select: { year: true, meetings: { select: { startDate: true }, orderBy: { startDate: "asc" }, take: 1 } },
    orderBy: { year: "desc" },
  });
  const started = seasons.find((s) => s.meetings[0] && s.meetings[0].startDate <= now);
  return started?.year ?? seasons[0]?.year ?? now.getUTCFullYear();
}

/** Seasons with a calendar, newest first (for season selectors). */
export async function listSeasons(championship: ChampionshipCode): Promise<number[]> {
  const rows = await db.season.findMany({
    where: { championship: { code: championship }, meetings: { some: {} } },
    select: { year: true },
    orderBy: { year: "desc" },
  });
  return rows.map((r) => r.year);
}

/** Has this season's standings been fully synced from a licensed/real source? (history seasons are partial) */
async function hasFullStandings(championship: ChampionshipCode, season: number): Promise<boolean> {
  if (championship !== "F1") return false; // no licensed F2/F3 results feed configured
  const row = await db.providerSync.findUnique({ where: { provider_job: { provider: "jolpica", job: `season:${season}` } } });
  return Boolean(row?.lastOkAt);
}

/**
 * Standings after `afterRound` (default: latest available snapshot). Returns null when no real data
 * exists — e.g. all F2/F3 (no licensed feed) or a season that was only partially synced for careers.
 */
export async function getStandings(
  championship: ChampionshipCode,
  season: number,
  kind: "DRIVER" | "TEAM",
  afterRound?: number,
): Promise<StandingsTable | null> {
  if (!(await hasFullStandings(championship, season))) return null;
  const s = await db.season.findFirst({ where: { year: season, championship: { code: championship } }, select: { id: true } });
  if (!s) return null;
  const round =
    afterRound ??
    (await db.standing.aggregate({ where: { seasonId: s.id, kind }, _max: { afterRound: true } }))._max.afterRound;
  if (round == null) return null;
  const rows = await db.standing.findMany({
    where: { seasonId: s.id, kind, afterRound: round },
    include: { driver: true, team: { include: { seasonEntries: { where: { seasonId: s.id } } } } },
    orderBy: { position: "asc" },
  });
  if (!rows.length) return null;
  const latest = rows.reduce((a, b) => ((a.fetchedAt?.getTime() ?? 0) >= (b.fetchedAt?.getTime() ?? 0) ? a : b));
  return {
    championship,
    season,
    kind,
    afterRound: round,
    rows: rows.map((r) => {
      const entry = r.team?.seasonEntries[0];
      return {
        position: r.position,
        points: r.points,
        wins: r.wins,
        ...(r.driver
          ? { driver: { slug: r.driver.slug, firstName: r.driver.firstName, lastName: r.driver.lastName, code: r.driver.code } }
          : {}),
        team: r.team ? { slug: r.team.slug, name: entry?.entryName ?? r.team.name, primaryColor: entry?.primaryColor ?? "#6B7482" } : null,
      };
    }),
    provenance: provenanceOf({ source: latest.source, fetchedAt: latest.fetchedAt, isFixture: false }),
  };
}
