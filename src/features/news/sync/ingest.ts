import "server-only";
import { createHash } from "node:crypto";
import type { ChampionshipCode } from "@/contracts/common";
import { db } from "@/server/db";
import { logger } from "@/server/logger";
import { classifyCategory, detectBreaking } from "../lib/classify";
import { associateArticle, isSingleSeaterRelevant } from "../lib/entities";
import { canonicaliseUrl, isNearDuplicate, titleSignature, titleTokenSet, type DedupeCandidate } from "../lib/text";
import { RssNewsProvider, type RssArticle } from "../providers/rss";
import { applyAssociations, ensureChampionships, loadDictionary } from "./associate";
import { seedNewsSources } from "./seed";
import { NEWS_LICENCE_NOTE, SOURCE_BY_SLUG } from "./sources";

export interface NewsIngestionReport {
  sources: number;
  inserted: number;
  /** canonical-URL duplicates skipped + cross-source near-duplicates stored with duplicateOfId */
  duplicates: number;
  errors: string[];
  updated: number;
  nearDuplicates: number;
  urlDuplicatesSkipped: number;
  filteredIrrelevant: number;
  fetched: number;
  durationMs: number;
}

const FETCH_CONCURRENCY = 4;

async function mapBounded<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

const dedupeKeyOf = (title: string) => createHash("sha1").update(titleSignature(title)).digest("hex").slice(0, 24);

interface Candidate extends DedupeCandidate {
  id: string;
  sourceId: string;
  primaryId: string;
}

let running: Promise<NewsIngestionReport> | null = null;

/** Fetch all enabled feeds, normalise, de-duplicate, classify, associate entities, persist. Single-flight. */
export function runNewsIngestion(): Promise<NewsIngestionReport> {
  running ??= ingest().finally(() => {
    running = null;
  });
  return running;
}

async function ingest(): Promise<NewsIngestionReport> {
  const started = Date.now();
  const report: NewsIngestionReport = {
    sources: 0,
    inserted: 0,
    duplicates: 0,
    errors: [],
    updated: 0,
    nearDuplicates: 0,
    urlDuplicatesSkipped: 0,
    filteredIrrelevant: 0,
    fetched: 0,
    durationMs: 0,
  };

  await seedNewsSources(db);
  const [champIds, { dict }] = await Promise.all([ensureChampionships(db), loadDictionary(db)]);
  const sources = await db.newsSource.findMany({ where: { enabled: true, feedUrl: { not: null } } });
  report.sources = sources.length;

  // 1. Fetch concurrently (bounded; per-host throttling lives in fetchWithRetry).
  const fetched = await mapBounded(sources, FETCH_CONCURRENCY, async (src) => {
    const provider = new RssNewsProvider({
      slug: src.slug,
      name: src.name,
      feedUrl: src.feedUrl!,
      championshipHint: (src.championshipHint as ChampionshipCode | null) ?? null,
      licenceNote: src.licenceNote ?? NEWS_LICENCE_NOTE,
    });
    try {
      const items = await provider.fetchLatest();
      await db.newsSource.update({ where: { id: src.id }, data: { lastFetchedAt: new Date(), lastError: null } });
      return items.map((item) => ({ item, src }));
    } catch (e) {
      const msg = `${src.slug}: ${e instanceof Error ? e.message : String(e)}`.slice(0, 500);
      report.errors.push(msg);
      logger.warn("news.fetch failed", { source: src.slug, err: msg });
      await db.newsSource.update({ where: { id: src.id }, data: { lastFetchedAt: new Date(), lastError: msg } });
      return [] as { item: RssArticle; src: (typeof sources)[number] }[];
    }
  });
  const all = fetched.flat().sort((a, b) => a.item.publishedAt.getTime() - b.item.publishedAt.getTime());
  report.fetched = all.length;
  if (all.length === 0) return finish(report, started);

  // 2. Preload state for de-duplication.
  const minPub = new Date(all[0].item.publishedAt.getTime() - 36 * 3600_000);
  const existingRows = await db.newsArticle.findMany({
    where: { OR: [{ publishedAt: { gte: minPub } }, { sourceId: { in: sources.map((s) => s.id) }, externalId: { in: all.map((a) => a.item.externalId) } }] },
    select: { id: true, sourceId: true, externalId: true, canonicalUrl: true, title: true, excerpt: true, publishedAt: true, duplicateOfId: true },
  });
  const byExternal = new Map(existingRows.map((r) => [`${r.sourceId}|${r.externalId}`, r]));
  const canonicalUrls = new Set(
    (
      await db.newsArticle.findMany({
        where: { canonicalUrl: { in: all.map((a) => canonicaliseUrl(a.item.url)) } },
        select: { canonicalUrl: true },
      })
    ).map((r) => r.canonicalUrl),
  );
  const candidates: Candidate[] = existingRows
    .filter((r) => r.publishedAt >= minPub)
    .map((r) => ({
      id: r.id,
      sourceId: r.sourceId,
      primaryId: r.duplicateOfId ?? r.id,
      publishedAt: r.publishedAt,
      titleTokens: titleTokenSet(r.title),
      excerptTokens: r.excerpt ? titleTokenSet(r.excerpt) : null,
    }));
  const primaryDate = new Map(existingRows.map((r) => [r.id, r.publishedAt]));
  const seenThisRun = new Set<string>();

  // 3. Persist, oldest first, so the earliest report of a story becomes the primary.
  for (const { item, src } of all) {
    const key = `${src.id}|${item.externalId}`;
    if (seenThisRun.has(key)) continue;
    seenThisRun.add(key);
    const official = SOURCE_BY_SLUG.get(src.slug)?.official ?? null;
    const hint = (src.championshipHint as ChampionshipCode | null) ?? null;
    const category = classifyCategory({ title: item.title, excerpt: item.excerpt, rawTags: item.rawTags, officialSource: official });
    const canonicalUrl = canonicaliseUrl(item.url);

    try {
      // (a) same source + externalId → update in place (never overwrite a real date with an estimate).
      const existing = byExternal.get(key);
      if (existing) {
        const changed = existing.title !== item.title || (existing.excerpt ?? null) !== item.excerpt;
        await db.newsArticle.update({
          where: { id: existing.id },
          data: {
            title: item.title,
            excerpt: item.excerpt,
            imageUrl: item.imageUrl,
            author: item.author,
            url: item.url,
            category,
            ...(item.publishedAtEstimated ? {} : { publishedAt: item.publishedAt }),
          },
        });
        if (changed) {
          const result = associateArticle(dict, { title: item.title, excerpt: item.excerpt, rawTags: item.rawTags, publishedAt: existing.publishedAt, championshipHint: hint });
          await applyAssociations(db, existing.id, result, champIds);
        }
        report.updated++;
        continue;
      }

      // (b) same canonical URL already stored (any source) → skip.
      if (canonicalUrls.has(canonicalUrl)) {
        report.urlDuplicatesSkipped++;
        report.duplicates++;
        continue;
      }

      const ctx = { title: item.title, excerpt: item.excerpt, rawTags: item.rawTags, publishedAt: item.publishedAt, championshipHint: hint };
      const result = associateArticle(dict, ctx);
      if (!hint && !isSingleSeaterRelevant(result, ctx)) {
        report.filteredIrrelevant++;
        continue;
      }

      // (c) cross-source near-duplicate → insert, pointing at the earliest primary.
      const me: DedupeCandidate = {
        titleTokens: titleTokenSet(item.title),
        excerptTokens: item.excerpt ? titleTokenSet(item.excerpt) : null,
        publishedAt: item.publishedAt,
      };
      let duplicateOfId: string | null = null;
      for (const c of candidates) {
        if (c.sourceId === src.id || !isNearDuplicate(me, c)) continue;
        const pd = primaryDate.get(c.primaryId) ?? c.publishedAt;
        if (!duplicateOfId || pd < (primaryDate.get(duplicateOfId) ?? pd)) duplicateOfId = c.primaryId;
      }

      const created = await db.newsArticle.create({
        data: {
          sourceId: src.id,
          externalId: item.externalId,
          url: item.url,
          canonicalUrl,
          dedupeKey: dedupeKeyOf(item.title),
          duplicateOfId,
          title: item.title,
          excerpt: item.excerpt,
          imageUrl: item.imageUrl,
          author: item.author,
          publishedAt: item.publishedAt,
          category,
          isBreaking: detectBreaking(item.title, item.publishedAt),
          seasonYear: result.seasonYear,
        },
        select: { id: true },
      });
      await applyAssociations(db, created.id, result, champIds);
      canonicalUrls.add(canonicalUrl);
      primaryDate.set(created.id, item.publishedAt);
      candidates.push({ ...me, id: created.id, sourceId: src.id, primaryId: duplicateOfId ?? created.id });
      report.inserted++;
      if (duplicateOfId) {
        report.nearDuplicates++;
        report.duplicates++;
      }
    } catch (e) {
      const msg = `${src.slug}/${item.externalId}: ${e instanceof Error ? e.message.split("\n").slice(-1)[0] : String(e)}`.slice(0, 300);
      report.errors.push(msg);
      logger.warn("news.persist failed", { err: msg });
    }
  }

  return finish(report, started);
}

async function finish(report: NewsIngestionReport, started: number): Promise<NewsIngestionReport> {
  report.durationMs = Date.now() - started;
  const now = new Date();
  const allFailed = report.sources > 0 && report.errors.length >= report.sources && report.fetched === 0;
  await db.providerSync.upsert({
    where: { provider_job: { provider: "rss", job: "news-ingest" } },
    update: { lastRunAt: now, ...(allFailed ? {} : { lastOkAt: now }), lastError: report.errors.length ? report.errors.slice(0, 10).join(" | ").slice(0, 2000) : null, itemsLastRun: report.inserted },
    create: { provider: "rss", job: "news-ingest", lastRunAt: now, lastOkAt: allFailed ? null : now, lastError: report.errors.length ? report.errors.slice(0, 10).join(" | ").slice(0, 2000) : null, itemsLastRun: report.inserted },
  });
  logger.info("news.ingest", { ...report, errors: report.errors.length });
  return report;
}
