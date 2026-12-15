import "server-only";
import type { ChampionshipCode } from "@/contracts/common";
import type { ResultRow, TeamProfile, TeamSummary } from "@/contracts/motorsport";
import { db } from "@/server/db";
import { driverSummaryOf, entryInclude, groupBy, provenanceOf, resultInclude, resultRowOf, teamSummaryOf, type EntryRow } from "./mappers";
import { getCurrentSeason } from "./seasons";

/** Teams entered in a championship season (default F1 current season), ordered by latest team standings. */
export async function listTeams(opts: { championship?: ChampionshipCode; season?: number } = {}): Promise<(TeamSummary & { provenance: ReturnType<typeof provenanceOf> })[]> {
  const championship = opts.championship ?? "F1";
  const season = opts.season ?? (await getCurrentSeason(championship));
  const entries = await db.teamSeasonEntry.findMany({
    where: { season: { year: season, championship: { code: championship } } },
    include: { team: true },
  });
  const seasonId = entries[0]?.seasonId;
  const order = new Map<string, number>();
  if (seasonId) {
    const max = await db.standing.aggregate({ where: { seasonId, kind: "TEAM" }, _max: { afterRound: true } });
    if (max._max.afterRound != null) {
      for (const s of await db.standing.findMany({ where: { seasonId, kind: "TEAM", afterRound: max._max.afterRound } }))
        if (s.teamId) order.set(s.teamId, s.position);
    }
  }
  return entries
    .map((e) => ({ ...teamSummaryOf(e.team, e, championship), provenance: provenanceOf(e.team), pos: order.get(e.teamId) ?? 999 }))
    .sort((a, b) => a.pos - b.pos || a.name.localeCompare(b.name))
    .map((x) => ({ id: x.id, slug: x.slug, name: x.name, logoUrl: x.logoUrl, primaryColor: x.primaryColor, secondaryColor: x.secondaryColor, championship: x.championship, provenance: x.provenance }));
}

export interface TeamProfileView extends TeamProfile {
  /** Race/sprint results of the team's drivers at the most recent completed meetings. */
  recentResults: ResultRow[];
  currentSeason: number | null;
}

export async function getTeamProfile(slug: string): Promise<TeamProfileView | null> {
  const team = await db.team.findUnique({
    where: { slug },
    include: { seasonEntries: { include: { season: { include: { championship: true } } }, orderBy: { season: { year: "desc" } } } },
  });
  if (!team) return null;
  const latest = team.seasonEntries[0] ?? null;
  const championship = latest?.season.championship.code ?? null;
  const summary = teamSummaryOf(team, latest, championship);

  const driverEntries = latest
    ? ((await db.driverSeasonEntry.findMany({
        where: { teamEntryId: latest.id },
        include: { ...entryInclude, driver: { include: { seasonEntries: { include: entryInclude } } } },
      })) as (EntryRow & { driver: { seasonEntries: EntryRow[] } & Parameters<typeof driverSummaryOf>[0] })[])
    : [];
  // Driver card shows the driver as of this team's season, even if they moved on later that year.
  const drivers = driverEntries
    .sort((a, b) => (a.carNumber ?? 999) - (b.carNumber ?? 999))
    .map((e) => {
      const s = driverSummaryOf(e.driver, e.driver.seasonEntries.filter((x) => x.seasonId === e.seasonId));
      return { ...s, team: summary, carNumber: e.carNumber ?? s.carNumber };
    });

  const teamStandings = await db.standing.findMany({
    where: { teamId: team.id, kind: "TEAM" },
    orderBy: { afterRound: "desc" },
    select: { seasonId: true, position: true, points: true },
  });
  const finalBySeason = new Map<string, (typeof teamStandings)[number]>();
  for (const s of teamStandings) if (!finalBySeason.has(s.seasonId)) finalBySeason.set(s.seasonId, s);
  const seasons = team.seasonEntries.map((e) => ({
    year: e.season.year,
    championship: e.season.championship.code,
    entryName: e.entryName,
    position: finalBySeason.get(e.seasonId)?.position || null,
    points: finalBySeason.get(e.seasonId)?.points ?? null,
  }));

  let recentResults: ResultRow[] = [];
  if (latest && driverEntries.length) {
    const driverIds = driverEntries.map((e) => e.driverId);
    const rows = await db.sessionResult.findMany({
      where: { driverId: { in: driverIds }, session: { type: "RACE", meeting: { seasonId: latest.seasonId } } },
      include: resultInclude,
      orderBy: { session: { startsAt: "desc" } },
      take: 40,
    });
    const byDriver = groupBy(
      driverEntries.flatMap((e) => e.driver.seasonEntries),
      (e) => e.driverId,
    );
    recentResults = rows.map((r) => resultRowOf(r, byDriver, true)).filter((r) => r.team?.slug === team.slug).slice(0, 10);
  }

  return {
    ...summary,
    fullName: team.fullName,
    base: team.base,
    foundedYear: team.foundedYear,
    history: team.history,
    drivers,
    seasons,
    recentResults,
    currentSeason: latest?.season.year ?? null,
    provenance: provenanceOf(team),
  };
}
