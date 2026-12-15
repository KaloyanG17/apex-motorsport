import "server-only";
import type { ChampionshipCode } from "@/contracts/common";
import type { NewsCategory } from "@/contracts/news";
import { cached } from "@/server/cache";
import { db } from "@/server/db";
import type { NewsFacets } from "../lib/types";

const MIN_CONF = 0.5;

/**
 * Filter-panel options with counts (non-duplicate articles, association confidence ≥ 0.5).
 * Drivers/teams: everyone with coverage or a seat in the last two seasons. Meetings: last two seasons
 * plus anything with coverage. Cached 5 min.
 */
export async function getNewsFacets(): Promise<NewsFacets> {
  return cached("news:facets:v1", 300, async () => {
    const primary = { duplicateOfId: null };
    const [maxSeason, driverCounts, teamCounts, meetingCounts, champCounts, catCounts, sourceCounts, total, lastIngest] = await Promise.all([
      db.season.aggregate({ _max: { year: true } }),
      db.articleDriver.groupBy({ by: ["driverId"], where: { confidence: { gte: MIN_CONF }, article: primary }, _count: { _all: true } }),
      db.articleTeam.groupBy({ by: ["teamId"], where: { confidence: { gte: MIN_CONF }, article: primary }, _count: { _all: true } }),
      db.articleMeeting.groupBy({ by: ["meetingId"], where: { confidence: { gte: MIN_CONF }, article: primary }, _count: { _all: true } }),
      db.articleChampionship.groupBy({ by: ["championshipId"], where: { confidence: { gte: 0.7 }, article: primary }, _count: { _all: true } }),
      db.newsArticle.groupBy({ by: ["category"], where: primary, _count: { _all: true } }),
      db.newsArticle.groupBy({ by: ["sourceId"], where: primary, _count: { _all: true } }),
      db.newsArticle.count({ where: primary }),
      db.newsArticle.aggregate({ _max: { ingestedAt: true } }),
    ]);
    const recentYear = (maxSeason._max.year ?? new Date().getUTCFullYear()) - 1;
    const dCount = new Map(driverCounts.map((r) => [r.driverId, r._count._all]));
    const tCount = new Map(teamCounts.map((r) => [r.teamId, r._count._all]));
    const mCount = new Map(meetingCounts.map((r) => [r.meetingId, r._count._all]));
    const sCount = new Map(sourceCounts.map((r) => [r.sourceId, r._count._all]));

    const [drivers, teams, meetings, sources, champs] = await Promise.all([
      db.driver.findMany({
        where: { OR: [{ id: { in: [...dCount.keys()] } }, { seasonEntries: { some: { season: { year: { gte: recentYear } } } } }] },
        select: {
          id: true,
          slug: true,
          firstName: true,
          lastName: true,
          imageUrl: true,
          seasonEntries: {
            orderBy: { season: { year: "desc" } },
            take: 1,
            select: {
              season: { select: { championship: { select: { code: true } } } },
              teamEntry: { select: { primaryColor: true, entryName: true } },
            },
          },
        },
      }),
      db.team.findMany({
        where: { OR: [{ id: { in: [...tCount.keys()] } }, { seasonEntries: { some: { season: { year: { gte: recentYear } } } } }] },
        select: {
          id: true,
          slug: true,
          name: true,
          logoUrl: true,
          seasonEntries: { orderBy: { season: { year: "desc" } }, take: 1, select: { primaryColor: true, season: { select: { championship: { select: { code: true } } } } } },
        },
      }),
      db.meeting.findMany({
        where: { OR: [{ id: { in: [...mCount.keys()] } }, { season: { year: { gte: recentYear } } }] },
        select: {
          id: true,
          slug: true,
          name: true,
          round: true,
          startDate: true,
          country: true,
          circuit: { select: { name: true, locality: true } },
          season: { select: { year: true, championship: { select: { code: true } } } },
        },
      }),
      db.newsSource.findMany({ where: { enabled: true }, select: { id: true, slug: true, name: true, homepage: true, lastFetchedAt: true, lastError: true } }),
      db.championship.findMany({ select: { id: true, code: true } }),
    ]);

    // One publisher brand may own several feeds (Autosport F1/F3) — keep feeds separate: they are filterable sources.
    return {
      drivers: drivers
        .map((d) => ({
          slug: d.slug,
          label: `${d.firstName} ${d.lastName}`,
          firstName: d.firstName,
          lastName: d.lastName,
          imageUrl: d.imageUrl,
          color: d.seasonEntries[0]?.teamEntry.primaryColor ?? null,
          teamName: d.seasonEntries[0]?.teamEntry.entryName ?? null,
          championship: (d.seasonEntries[0]?.season.championship.code as ChampionshipCode | undefined) ?? null,
          count: dCount.get(d.id) ?? 0,
        }))
        .sort((a, b) => b.count - a.count || a.lastName.localeCompare(b.lastName)),
      teams: teams
        .map((t) => ({
          slug: t.slug,
          label: t.name,
          logoUrl: t.logoUrl,
          color: t.seasonEntries[0]?.primaryColor ?? null,
          championship: (t.seasonEntries[0]?.season.championship.code as ChampionshipCode | undefined) ?? null,
          count: tCount.get(t.id) ?? 0,
        }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
      meetings: meetings
        .map((m) => ({
          slug: m.slug,
          label: m.name,
          season: m.season.year,
          round: m.round,
          championship: m.season.championship.code as ChampionshipCode,
          circuit: m.circuit?.name ?? null,
          location: [m.circuit?.locality, m.country].filter(Boolean).join(", ") || null,
          startDate: m.startDate.toISOString(),
          count: mCount.get(m.id) ?? 0,
        }))
        .sort((a, b) => b.startDate.localeCompare(a.startDate)),
      publishers: sources
        .map((s) => ({
          slug: s.slug,
          name: s.name,
          homepage: s.homepage,
          count: sCount.get(s.id) ?? 0,
          lastFetchedAt: s.lastFetchedAt?.toISOString() ?? null,
          healthy: !s.lastError,
        }))
        .filter((s) => s.count > 0 || s.healthy)
        .sort((a, b) => b.count - a.count),
      championships: (["F1", "F2", "F3"] as ChampionshipCode[]).map((code) => {
        const id = champs.find((c) => c.code === code)?.id;
        return { code, count: champCounts.find((c) => c.championshipId === id)?._count._all ?? 0 };
      }),
      categories: catCounts
        .map((c) => ({ category: c.category as NewsCategory, count: c._count._all }))
        .sort((a, b) => b.count - a.count),
      totalArticles: total,
      lastIngestedAt: lastIngest._max.ingestedAt?.toISOString() ?? null,
    };
  });
}
