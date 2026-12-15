/**
 * Pure NewsFilter → Prisma `where` translation + relevance scoring.
 * Semantics (contract: src/contracts/news.ts):
 *  - within a category (drivers / teams / meetings): OR by default, AND when that category's mode is "ALL";
 *  - across categories: AND;
 *  - championships / categories / publishers / sessionTypes: OR within, AND across;
 *  - exclude*: drop the article if associated with ANY excluded id (any confidence);
 *  - minRelevance: every entity/championship association used to satisfy a constraint must have
 *    confidence ≥ minRelevance; with no entity constraint it requires at least one association ≥ minRelevance;
 *  - duplicates (duplicateOfId != null) are never returned.
 *
 * Session type ⇒ condition mapping (there is no session column on articles):
 *  QUALIFYING        → category QUALIFYING
 *  SPRINT_QUALIFYING → category QUALIFYING AND title mentions "sprint" (or "sprint qualifying/shootout")
 *  RACE              → category RACE_REPORT
 *  SPRINT            → title mentions "sprint" AND category RACE_REPORT (or "sprint race")
 *  PRACTICE_1/2/3    → title mentions FP1/FP2/FP3, "first/second/third practice", "practice 1/2/3"
 *  Multiple session types are OR-ed together; the session constraint is AND-ed with everything else.
 */
import type { Prisma } from "@/generated/prisma/client";
import type { ChampionshipCode } from "@/contracts/common";
import type { NewsFilter } from "@/contracts/news";

type Where = Prisma.NewsArticleWhereInput;
type SessionType = NewsFilter["sessionTypes"][number];

export interface ResolvedIds {
  drivers: Map<string, string>; // slug → id
  teams: Map<string, string>;
  meetings: Map<string, string>;
  publishers: Map<string, string>; // NewsSource slug → id
  championships: Map<ChampionshipCode, string>; // code → id
}

export const IMPOSSIBLE: Where = { id: { in: [] } };

const titleHas = (...needles: string[]): Where => ({
  OR: needles.map((n) => ({ title: { contains: n, mode: "insensitive" as const } })),
});

export const SESSION_TYPE_WHERE: Record<SessionType, Where> = {
  PRACTICE_1: titleHas("FP1", "first practice", "practice 1", "practice one", "opening practice"),
  PRACTICE_2: titleHas("FP2", "second practice", "practice 2", "practice two"),
  PRACTICE_3: titleHas("FP3", "third practice", "practice 3", "practice three", "final practice"),
  SPRINT_QUALIFYING: {
    OR: [{ AND: [{ category: "QUALIFYING" }, titleHas("sprint")] }, titleHas("sprint qualifying", "sprint shootout", "sprint pole")],
  },
  SPRINT: { OR: [{ AND: [{ category: "RACE_REPORT" }, titleHas("sprint")] }, titleHas("sprint race")] },
  QUALIFYING: { category: "QUALIFYING" },
  RACE: { category: "RACE_REPORT" },
};

/** Map selected slugs to ids. Returns null if the constraint can never be satisfied. */
function resolve(slugs: string[], map: Map<string, string>, mode: "ANY" | "ALL"): string[] | null {
  const ids = slugs.map((s) => map.get(s)).filter((x): x is string => !!x);
  if (mode === "ALL" && ids.length < slugs.length) return null;
  if (ids.length === 0) return null;
  return [...new Set(ids)];
}

export function hasEntityConstraint(f: NewsFilter): boolean {
  return f.drivers.length + f.teams.length + f.meetings.length + f.championships.length > 0;
}

/** True when the filter narrows results in any way (used to decide whether relevance is shown). */
export function isFilterActive(f: NewsFilter): boolean {
  return (
    hasEntityConstraint(f) ||
    !!f.q ||
    f.categories.length + f.publishers.length + f.sessionTypes.length + f.excludeDrivers.length + f.excludeTeams.length + f.excludeCategories.length > 0 ||
    !!f.from ||
    !!f.to ||
    f.minRelevance > 0
  );
}

export function buildNewsWhere(filter: NewsFilter, ids: ResolvedIds, opts: { ftsIds?: string[] | null } = {}): Where {
  const and: Where[] = [{ duplicateOfId: null }];
  const minRel = filter.minRelevance ?? 0;
  const conf = minRel > 0 ? { confidence: { gte: minRel } } : {};

  // Championships (always ANY)
  if (filter.championships.length) {
    const champIds = filter.championships.map((c) => ids.championships.get(c)).filter((x): x is string => !!x);
    if (champIds.length === 0) return { AND: [...and, IMPOSSIBLE] };
    and.push({ championships: { some: { championshipId: { in: champIds }, ...conf } } });
  }

  const entity = (
    slugs: string[],
    mode: "ANY" | "ALL",
    map: Map<string, string>,
    rel: "drivers" | "teams" | "meetings",
    key: "driverId" | "teamId" | "meetingId",
  ): boolean => {
    if (!slugs.length) return true;
    const resolved = resolve(slugs, map, mode);
    if (!resolved) return false;
    if (mode === "ALL") {
      for (const id of resolved) and.push({ [rel]: { some: { [key]: id, ...conf } } } as Where);
    } else {
      and.push({ [rel]: { some: { [key]: { in: resolved }, ...conf } } } as Where);
    }
    return true;
  };
  if (!entity(filter.drivers, filter.driverMode, ids.drivers, "drivers", "driverId")) return { AND: [...and, IMPOSSIBLE] };
  if (!entity(filter.teams, filter.teamMode, ids.teams, "teams", "teamId")) return { AND: [...and, IMPOSSIBLE] };
  if (!entity(filter.meetings, filter.meetingMode, ids.meetings, "meetings", "meetingId")) return { AND: [...and, IMPOSSIBLE] };

  // minRelevance without any entity constraint: require some sufficiently confident association.
  if (minRel > 0 && !hasEntityConstraint(filter)) {
    and.push({
      OR: [
        { drivers: { some: conf } },
        { teams: { some: conf } },
        { meetings: { some: conf } },
        { championships: { some: conf } },
      ],
    });
  }

  // Excludes (any association, regardless of confidence). Unknown slugs exclude nothing.
  const exDrivers = filter.excludeDrivers.map((s) => ids.drivers.get(s)).filter((x): x is string => !!x);
  if (exDrivers.length) and.push({ drivers: { none: { driverId: { in: exDrivers } } } });
  const exTeams = filter.excludeTeams.map((s) => ids.teams.get(s)).filter((x): x is string => !!x);
  if (exTeams.length) and.push({ teams: { none: { teamId: { in: exTeams } } } });

  if (filter.categories.length) and.push({ category: { in: [...filter.categories] } });
  if (filter.excludeCategories.length) and.push({ category: { notIn: [...filter.excludeCategories] } });

  if (filter.publishers.length) {
    const src = filter.publishers.map((s) => ids.publishers.get(s)).filter((x): x is string => !!x);
    if (!src.length) return { AND: [...and, IMPOSSIBLE] };
    and.push({ sourceId: { in: src } });
  }

  if (filter.sessionTypes.length) {
    const parts = [...new Set(filter.sessionTypes)].map((s) => SESSION_TYPE_WHERE[s]);
    and.push(parts.length === 1 ? parts[0] : { OR: parts });
  }

  if (filter.from || filter.to) {
    and.push({
      publishedAt: {
        ...(filter.from ? { gte: new Date(filter.from) } : {}),
        ...(filter.to ? { lte: new Date(filter.to) } : {}),
      },
    });
  }

  if (filter.q) {
    if (!opts.ftsIds || opts.ftsIds.length === 0) return { AND: [...and, IMPOSSIBLE] };
    and.push({ id: { in: opts.ftsIds } });
  }

  return { AND: and };
}

/** Keyset condition for "recent" ordering (publishedAt desc, id desc). */
export function recentCursorWhere(cursor: { p: string; i: string }): Where {
  const p = new Date(cursor.p);
  return { OR: [{ publishedAt: { lt: p } }, { AND: [{ publishedAt: p }, { id: { lt: cursor.i } }] }] };
}

// ── Relevance ─────────────────────────────────────────────────────────

export interface ArticleAssocLite {
  drivers: { driverId: string; confidence: number }[];
  teams: { teamId: string; confidence: number }[];
  meetings: { meetingId: string; confidence: number }[];
  championships: { championshipId: string; confidence: number }[];
}

/**
 * 0..1 relevance of an article to the active filter.
 * Entity part: per constrained category, ANY → best matching confidence, ALL → mean over selected ids;
 * averaged across constrained categories. Text part: normalised FTS rank (0..1).
 * Both present ⇒ 0.7·entity + 0.3·text. Neither ⇒ null (relevance not meaningful).
 */
export function scoreRelevance(filter: NewsFilter, ids: ResolvedIds, a: ArticleAssocLite, ftsRankNorm: number | null = null): number | null {
  const parts: number[] = [];
  const cat = (slugs: string[], mode: "ANY" | "ALL", map: Map<string, string>, assoc: { id: string; confidence: number }[]) => {
    if (!slugs.length) return;
    const confs = slugs.map((s) => {
      const id = map.get(s);
      return id ? (assoc.find((x) => x.id === id)?.confidence ?? 0) : 0;
    });
    parts.push(mode === "ALL" ? confs.reduce((x, y) => x + y, 0) / confs.length : Math.max(...confs));
  };
  cat(filter.drivers, filter.driverMode, ids.drivers, a.drivers.map((d) => ({ id: d.driverId, confidence: d.confidence })));
  cat(filter.teams, filter.teamMode, ids.teams, a.teams.map((d) => ({ id: d.teamId, confidence: d.confidence })));
  cat(filter.meetings, filter.meetingMode, ids.meetings, a.meetings.map((d) => ({ id: d.meetingId, confidence: d.confidence })));
  if (filter.championships.length) {
    const champIds = new Map(filter.championships.map((c) => [c as string, ids.championships.get(c) ?? ""]));
    cat(filter.championships, "ANY", champIds, a.championships.map((d) => ({ id: d.championshipId, confidence: d.confidence })));
  }
  const entity = parts.length ? parts.reduce((x, y) => x + y, 0) / parts.length : null;
  let score: number | null;
  if (entity !== null && ftsRankNorm !== null) score = 0.7 * entity + 0.3 * ftsRankNorm;
  else score = entity ?? ftsRankNorm;
  return score === null ? null : Math.round(Math.max(0, Math.min(1, score)) * 100) / 100;
}

// ── Cursor ────────────────────────────────────────────────────────────

export type NewsCursor = { k: "r"; p: string; i: string } | { k: "o"; o: number };

export function encodeCursor(c: NewsCursor): string {
  return Buffer.from(JSON.stringify(c), "utf8").toString("base64url");
}

export function decodeCursor(s: string | undefined | null): NewsCursor | null {
  if (!s) return null;
  try {
    const v = JSON.parse(Buffer.from(s, "base64url").toString("utf8")) as NewsCursor;
    if (v && v.k === "r" && typeof v.p === "string" && typeof v.i === "string" && !Number.isNaN(Date.parse(v.p))) return v;
    if (v && v.k === "o" && Number.isInteger(v.o) && v.o >= 0) return v;
  } catch {
    /* invalid cursor → first page */
  }
  return null;
}
