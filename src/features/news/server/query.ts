import "server-only";
import type { ChampionshipCode, EntityRef, PageInput } from "@/contracts/common";
import { PageInputSchema } from "@/contracts/common";
import { NewsFilterSchema, type ArticleCard, type NewsFeedPage, type NewsFilter, type NewsFilterInput } from "@/contracts/news";
import { Prisma } from "@/generated/prisma/client";
import { cached } from "@/server/cache";
import { db } from "@/server/db";
import {
  buildNewsWhere,
  decodeCursor,
  encodeCursor,
  hasEntityConstraint,
  isFilterActive,
  recentCursorWhere,
  scoreRelevance,
  type ResolvedIds,
} from "../lib/filter-where";
import type { ArticleDetail } from "../lib/types";
import { ARTICLE_CARD_INCLUDE, toArticleCard, type ArticleWithCard } from "./mappers";

const RELEVANT_CANDIDATE_CAP = 1000;

async function resolveIds(f: NewsFilter): Promise<ResolvedIds> {
  const driverSlugs = [...new Set([...f.drivers, ...f.excludeDrivers])];
  const teamSlugs = [...new Set([...f.teams, ...f.excludeTeams])];
  const [drivers, teams, meetings, publishers, championships] = await Promise.all([
    driverSlugs.length ? db.driver.findMany({ where: { slug: { in: driverSlugs } }, select: { id: true, slug: true } }) : [],
    teamSlugs.length ? db.team.findMany({ where: { slug: { in: teamSlugs } }, select: { id: true, slug: true } }) : [],
    f.meetings.length ? db.meeting.findMany({ where: { slug: { in: f.meetings } }, select: { id: true, slug: true } }) : [],
    f.publishers.length ? db.newsSource.findMany({ where: { slug: { in: f.publishers } }, select: { id: true, slug: true } }) : [],
    f.championships.length ? db.championship.findMany({ select: { id: true, code: true } }) : [],
  ]);
  return {
    drivers: new Map(drivers.map((x) => [x.slug, x.id])),
    teams: new Map(teams.map((x) => [x.slug, x.id])),
    meetings: new Map(meetings.map((x) => [x.slug, x.id])),
    publishers: new Map(publishers.map((x) => [x.slug, x.id])),
    championships: new Map(championships.map((x) => [x.code as ChampionshipCode, x.id])),
  };
}

/** Postgres FTS over the trigger-maintained tsvector (title weight A, excerpt weight B). Parameterised. */
async function fullTextSearch(q: string): Promise<Map<string, number>> {
  const rows = await db.$queryRaw<{ id: string; rank: number }[]>`
    SELECT a."id", ts_rank_cd(a."searchVector", query)::float8 AS rank
    FROM "NewsArticle" a, websearch_to_tsquery('english', ${q}) query
    WHERE a."searchVector" @@ query AND a."duplicateOfId" IS NULL
    ORDER BY rank DESC
    LIMIT ${RELEVANT_CANDIDATE_CAP}`;
  const max = rows.reduce((m, r) => Math.max(m, Number(r.rank)), 0) || 1;
  return new Map(rows.map((r) => [r.id, Number(r.rank) / max]));
}

type AssocLite = Pick<ArticleWithCard, "drivers" | "teams" | "meetings" | "championships">;

/** Query the news feed exactly per the NewsFilter contract. Never returns duplicates. */
export async function queryNews(filterInput: NewsFilter | NewsFilterInput, pageInput: Partial<PageInput> = {}): Promise<NewsFeedPage> {
  const filter = NewsFilterSchema.parse(filterInput);
  const page = PageInputSchema.parse(pageInput);
  const ids = await resolveIds(filter);
  const fts = filter.q ? await fullTextSearch(filter.q) : null;
  const where = buildNewsWhere(filter, ids, { ftsIds: fts ? [...fts.keys()] : null });
  const scoring = hasEntityConstraint(filter) || !!filter.q;
  const rel = (a: AssocLite & { id: string }) =>
    scoring && isFilterActive(filter) ? scoreRelevance(filter, ids, a, fts ? (fts.get(a.id) ?? 0) : null) : null;

  const total = await db.newsArticle.count({ where });

  if (filter.sort === "relevant" && scoring) {
    const cands = await db.newsArticle.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: RELEVANT_CANDIDATE_CAP,
      select: {
        id: true,
        publishedAt: true,
        drivers: { select: { driverId: true, confidence: true } },
        teams: { select: { teamId: true, confidence: true } },
        meetings: { select: { meetingId: true, confidence: true } },
        championships: { select: { championshipId: true, confidence: true } },
      },
    });
    const scored = cands
      .map((c) => ({ id: c.id, t: c.publishedAt.getTime(), s: scoreRelevance(filter, ids, c, fts ? (fts.get(c.id) ?? 0) : null) ?? 0 }))
      .sort((a, b) => b.s - a.s || b.t - a.t);
    const cur = decodeCursor(page.cursor);
    const offset = cur?.k === "o" ? cur.o : 0;
    const slice = scored.slice(offset, offset + page.limit);
    const rows = await db.newsArticle.findMany({ where: { id: { in: slice.map((s) => s.id) } }, include: ARTICLE_CARD_INCLUDE });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const items = slice.flatMap((s) => {
      const r = byId.get(s.id);
      return r ? [toArticleCard(r, s.s)] : [];
    });
    return {
      items,
      total,
      nextCursor: offset + page.limit < scored.length ? encodeCursor({ k: "o", o: offset + page.limit }) : null,
      appliedFilter: filter,
    };
  }

  const cur = decodeCursor(page.cursor);
  const rows = await db.newsArticle.findMany({
    where: cur?.k === "r" ? { AND: [where, recentCursorWhere(cur)] } : where,
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: page.limit + 1,
    include: ARTICLE_CARD_INCLUDE,
  });
  const hasMore = rows.length > page.limit;
  const items = rows.slice(0, page.limit);
  const last = items[items.length - 1];
  return {
    items: items.map((r) => toArticleCard(r, rel(r))),
    total,
    nextCursor: hasMore && last ? encodeCursor({ k: "r", p: last.publishedAt.toISOString(), i: last.id }) : null,
    appliedFilter: filter,
  };
}

/** Single article + related coverage + other publishers' copies of the same story. */
export async function getArticle(id: string): Promise<ArticleDetail | null> {
  if (!id || id.length > 64) return null;
  const a = await db.newsArticle.findUnique({
    where: { id },
    include: {
      ...ARTICLE_CARD_INCLUDE,
      duplicateOf: { select: { id: true, title: true } },
    },
  });
  if (!a) return null;
  const primaryId = a.duplicateOfId ?? a.id;
  const copies = await db.newsArticle.findMany({
    where: { OR: [{ duplicateOfId: primaryId }, { id: primaryId }], NOT: { id: a.id } },
    select: { id: true, title: true, url: true, source: { select: { slug: true, name: true } } },
    orderBy: { publishedAt: "asc" },
    take: 10,
  });

  const driverIds = a.drivers.filter((d) => d.isPrimary || d.confidence >= 0.75).map((d) => d.driverId);
  const teamIds = a.teams.filter((t) => t.isPrimary || t.confidence >= 0.8).map((t) => t.teamId);
  const meetingIds = a.meetings.map((m) => m.meetingId);
  const window = 21 * 86400_000;
  const near = { gte: new Date(a.publishedAt.getTime() - window), lte: new Date(a.publishedAt.getTime() + window) };
  const excluded = [a.id, primaryId, ...copies.map((c) => c.id)];
  let related: ArticleWithCard[] = [];
  if (driverIds.length + teamIds.length + meetingIds.length > 0) {
    const cands = await db.newsArticle.findMany({
      where: {
        duplicateOfId: null,
        id: { notIn: excluded },
        publishedAt: near,
        OR: [
          ...(driverIds.length ? [{ drivers: { some: { driverId: { in: driverIds }, confidence: { gte: 0.6 } } } }] : []),
          ...(teamIds.length ? [{ teams: { some: { teamId: { in: teamIds }, confidence: { gte: 0.7 } } } }] : []),
          ...(meetingIds.length ? [{ meetings: { some: { meetingId: { in: meetingIds } } } }] : []),
        ],
      },
      include: ARTICLE_CARD_INCLUDE,
      orderBy: { publishedAt: "desc" },
      take: 40,
    });
    const overlap = (c: ArticleWithCard) =>
      c.drivers.filter((d) => driverIds.includes(d.driverId)).length * 2 +
      c.teams.filter((t) => teamIds.includes(t.teamId)).length +
      c.meetings.filter((m) => meetingIds.includes(m.meetingId)).length * 1.5 -
      Math.abs(c.publishedAt.getTime() - a.publishedAt.getTime()) / window;
    related = cands.sort((x, y) => overlap(y) - overlap(x)).slice(0, 6);
  }
  if (related.length < 3) {
    const more = await db.newsArticle.findMany({
      where: {
        duplicateOfId: null,
        id: { notIn: [...excluded, ...related.map((r) => r.id)] },
        category: a.category,
        publishedAt: near,
        championships: { some: { championshipId: { in: a.championships.map((c) => c.championshipId) } } },
      },
      include: ARTICLE_CARD_INCLUDE,
      orderBy: { publishedAt: "desc" },
      take: 6 - related.length,
    });
    related = [...related, ...more];
  }

  return {
    ...toArticleCard(a),
    related: related.map((r) => toArticleCard(r)),
    alsoReportedBy: copies.map((c) => ({ id: c.id, title: c.title, url: c.url, publisher: c.source })),
    duplicateOf: a.duplicateOf ? { id: a.duplicateOf.id, title: a.duplicateOf.title } : null,
  };
}

/** Home page modules. Cached 60s (memory/Redis) — call from a request-time (Suspense) component. */
export async function getHomeNews(): Promise<{ featured: ArticleCard | null; breaking: ArticleCard[]; latest: ArticleCard[]; trending: ArticleCard[] }> {
  return cached("news:home:v1", 60, async () => {
    const now = Date.now();
    const [latest, breaking, trending] = await Promise.all([
      db.newsArticle.findMany({ where: { duplicateOfId: null }, orderBy: { publishedAt: "desc" }, take: 13, include: ARTICLE_CARD_INCLUDE }),
      db.newsArticle.findMany({
        where: { duplicateOfId: null, isBreaking: true, publishedAt: { gte: new Date(now - 24 * 3600_000) } },
        orderBy: { publishedAt: "desc" },
        take: 5,
        include: ARTICLE_CARD_INCLUDE,
      }),
      db.newsArticle.findMany({
        where: { duplicateOfId: null, publishedAt: { gte: new Date(now - 48 * 3600_000) }, duplicates: { some: {} } },
        orderBy: [{ duplicates: { _count: "desc" } }, { publishedAt: "desc" }],
        take: 6,
        include: ARTICLE_CARD_INCLUDE,
      }),
    ]);
    const withImage = (xs: ArticleWithCard[]) => xs.find((x) => x.imageUrl);
    const featuredRow = withImage(breaking) ?? withImage(trending) ?? withImage(latest) ?? latest[0] ?? null;
    const notFeatured = (x: ArticleWithCard) => x.id !== featuredRow?.id;
    return {
      featured: featuredRow ? toArticleCard(featuredRow) : null,
      breaking: breaking.filter(notFeatured).map((r) => toArticleCard(r)),
      latest: latest.filter(notFeatured).slice(0, 12).map((r) => toArticleCard(r)),
      trending: trending.map((r) => toArticleCard(r)),
    };
  });
}

/** Drivers with the most (non-duplicate, confident) coverage over the last N days. */
export async function getTrendingDrivers(opts: {
  limit: number;
  championship?: ChampionshipCode;
  days?: number;
}): Promise<(EntityRef & { articleCount: number })[]> {
  const days = opts.days ?? 7;
  const limit = Math.max(1, Math.min(50, opts.limit));
  return cached(`news:trending-drivers:${opts.championship ?? "all"}:${days}:${limit}`, 300, async () => {
    const since = new Date(Date.now() - days * 86400_000);
    const champFilter = opts.championship
      ? Prisma.sql`AND EXISTS (SELECT 1 FROM "ArticleChampionship" ac JOIN "Championship" c ON c."id" = ac."championshipId"
                    WHERE ac."articleId" = a."id" AND c."code"::text = ${opts.championship} AND ac."confidence" >= 0.7)`
      : Prisma.empty;
    const rows = await db.$queryRaw<{ driverId: string; n: number }[]>`
      SELECT ad."driverId", COUNT(*)::int AS n
      FROM "ArticleDriver" ad JOIN "NewsArticle" a ON a."id" = ad."articleId"
      WHERE a."publishedAt" >= ${since} AND a."duplicateOfId" IS NULL AND ad."confidence" >= 0.6 ${champFilter}
      GROUP BY ad."driverId" ORDER BY n DESC LIMIT ${limit}`;
    if (!rows.length) return [];
    const drivers = await db.driver.findMany({
      where: { id: { in: rows.map((r) => r.driverId) } },
      select: {
        id: true,
        slug: true,
        firstName: true,
        lastName: true,
        imageUrl: true,
        seasonEntries: {
          orderBy: { season: { year: "desc" } },
          take: 1,
          select: { season: { select: { championship: { select: { code: true } } } }, teamEntry: { select: { primaryColor: true } } },
        },
      },
    });
    const byId = new Map(drivers.map((d) => [d.id, d]));
    return rows.flatMap((r) => {
      const d = byId.get(r.driverId);
      if (!d) return [];
      return [
        {
          kind: "driver" as const,
          id: d.id,
          slug: d.slug,
          label: `${d.firstName} ${d.lastName}`,
          championship: d.seasonEntries[0]?.season.championship.code as ChampionshipCode | undefined,
          color: d.seasonEntries[0]?.teamEntry.primaryColor,
          imageUrl: d.imageUrl,
          articleCount: Number(r.n),
        },
      ];
    });
  });
}

/** Latest confidently-associated coverage for a driver/team/meeting page. */
export async function getEntityNews(kind: "driver" | "team" | "meeting", slug: string, limit: number): Promise<ArticleCard[]> {
  const filter: NewsFilterInput =
    kind === "driver" ? { drivers: [slug] } : kind === "team" ? { teams: [slug] } : { meetings: [slug] };
  const page = await queryNews({ ...filter, minRelevance: 0.5 }, { limit: Math.max(1, Math.min(50, limit)) });
  return page.items;
}

/** Full-text article search, best match first (used by global search). */
export async function searchArticles(q: string, limit: number): Promise<ArticleCard[]> {
  const query = q.trim().slice(0, 200);
  if (!query) return [];
  const page = await queryNews({ q: query, sort: "relevant" }, { limit: Math.max(1, Math.min(50, limit)) });
  return page.items;
}
