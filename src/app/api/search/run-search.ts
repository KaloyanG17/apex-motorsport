import "server-only";
import { searchEntities } from "@/features/motorsport/server";
import { searchArticles } from "@/features/news/server";
import { logger } from "@/server/logger";
import { articleToHit, entityToHit, groupHits, matchChampionships, normalizeQuery } from "@/components/layout/search/build";
import { SEARCH_MIN_CHARS, type SearchHit, type SearchResponse } from "@/components/layout/search/types";

/**
 * Aggregates motorsport entities + news. Each source is independent (Promise.allSettled):
 * one failing source degrades the response instead of failing it.
 */
export async function runSearch(rawQ: string, opts: { perGroup: number; newsLimit?: number }): Promise<SearchResponse> {
  const q = normalizeQuery(rawQ);
  if (q.length < SEARCH_MIN_CHARS) return { q, groups: [], total: 0, degraded: [] };

  const [entities, articles] = await Promise.allSettled([
    searchEntities(q, opts.perGroup * 4),
    searchArticles(q, opts.newsLimit ?? opts.perGroup),
  ]);

  const degraded: SearchResponse["degraded"] = [];
  const hits: SearchHit[] = [...matchChampionships(q)];

  if (entities.status === "fulfilled") {
    for (const e of entities.value) {
      const h = entityToHit(e);
      if (h) hits.push(h);
    }
  } else {
    degraded.push("entities");
    logger.warn("search.entities failed", { err: String(entities.reason) });
  }

  if (articles.status === "fulfilled") {
    hits.push(...articles.value.map(articleToHit));
  } else {
    degraded.push("news");
    logger.warn("search.articles failed", { err: String(articles.reason) });
  }

  const groups = groupHits(hits, Math.max(opts.perGroup, opts.newsLimit ?? 0));
  // news may have its own (larger) cap; entity groups use perGroup
  for (const g of groups) if (g.key !== "news") g.items = g.items.slice(0, opts.perGroup);
  return { q, groups, total: groups.reduce((n, g) => n + g.items.length, 0), degraded };
}
