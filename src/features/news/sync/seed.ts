/**
 * Idempotent upsert of the verified publisher feeds (called by prisma/seed.ts and by runNewsIngestion()).
 * Takes the client as a parameter and imports nothing server-only, so it runs under plain tsx.
 * Re-running keeps `enabled`, `lastFetchedAt` and `lastError` as they are (operators may disable a feed).
 */
import type { PrismaClient } from "../../../generated/prisma/client";
import { NEWS_LICENCE_NOTE, NEWS_SOURCES } from "./sources";

export async function seedNewsSources(db: PrismaClient): Promise<void> {
  for (const s of NEWS_SOURCES) {
    const data = {
      name: s.name,
      homepage: s.homepage,
      kind: s.kind,
      feedUrl: s.feedUrl,
      championshipHint: s.championshipHint,
      licenceNote: NEWS_LICENCE_NOTE,
    };
    await db.newsSource.upsert({ where: { slug: s.slug }, update: data, create: { slug: s.slug, ...data } });
  }
}
