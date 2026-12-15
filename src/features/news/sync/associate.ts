import "server-only";
import type { ChampionshipCode } from "@/contracts/common";
import type { PrismaClient } from "@/generated/prisma/client";
import { db as defaultDb } from "@/server/db";
import { logger } from "@/server/logger";
import {
  associateArticle,
  buildDictionary,
  type AssociationResult,
  type Dictionary,
  type EntityCatalog,
} from "../lib/entities";

type Db = PrismaClient;

const CHAMPIONSHIP_ROWS = [
  { code: "F1" as const, name: "FIA Formula One World Championship", shortName: "Formula 1" },
  { code: "F2" as const, name: "FIA Formula 2 Championship", shortName: "Formula 2" },
  { code: "F3" as const, name: "FIA Formula 3 Championship", shortName: "Formula 3" },
];

/** Championship rows are fixed reference data (same values as prisma/seed.ts); make sure they exist. */
export async function ensureChampionships(db: Db = defaultDb): Promise<Map<ChampionshipCode, string>> {
  const existing = await db.championship.findMany({ select: { id: true, code: true } });
  const map = new Map(existing.map((c) => [c.code as ChampionshipCode, c.id]));
  for (const c of CHAMPIONSHIP_ROWS) {
    if (map.has(c.code)) continue;
    const row = await db.championship.upsert({ where: { code: c.code }, update: {}, create: c, select: { id: true } });
    map.set(c.code, row.id);
  }
  return map;
}

/**
 * Load drivers/teams/meetings/circuits as an alias catalog. Defensive: the motorsport tables may be
 * empty or partially populated while the Motorsport agent syncs — an empty catalog simply yields
 * championship-only associations, and reassociateRecent() can be re-run later.
 */
export async function loadEntityCatalog(db: Db = defaultDb): Promise<EntityCatalog> {
  const [drivers, teams, meetings] = await Promise.all([
    db.driver.findMany({
      select: {
        id: true,
        slug: true,
        firstName: true,
        lastName: true,
        seasonEntries: {
          select: { season: { select: { year: true, championship: { select: { code: true } } } }, teamEntry: { select: { teamId: true } } },
        },
      },
    }),
    db.team.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        fullName: true,
        seasonEntries: { select: { entryName: true, season: { select: { year: true, championship: { select: { code: true } } } } } },
      },
    }),
    db.meeting.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        country: true,
        startDate: true,
        circuit: { select: { name: true, locality: true } },
        season: { select: { year: true, championship: { select: { code: true } } } },
      },
    }),
  ]);
  return {
    drivers: drivers.map((d) => ({
      id: d.id,
      slug: d.slug,
      firstName: d.firstName,
      lastName: d.lastName,
      seasons: d.seasonEntries.map((e) => ({ year: e.season.year, championship: e.season.championship.code as ChampionshipCode })),
      teamIds: [...new Set(d.seasonEntries.map((e) => e.teamEntry.teamId))],
    })),
    teams: teams.map((t) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      fullName: t.fullName,
      entryNames: [...new Set(t.seasonEntries.map((e) => e.entryName))],
      seasons: t.seasonEntries.map((e) => ({ year: e.season.year, championship: e.season.championship.code as ChampionshipCode })),
    })),
    meetings: meetings.map((m) => ({
      id: m.id,
      slug: m.slug,
      name: m.name,
      country: m.country,
      circuitName: m.circuit?.name ?? null,
      circuitLocality: m.circuit?.locality ?? null,
      championship: m.season.championship.code as ChampionshipCode,
      seasonYear: m.season.year,
      startDate: m.startDate,
    })),
  };
}

export async function loadDictionary(db: Db = defaultDb): Promise<{ dict: Dictionary; catalog: EntityCatalog }> {
  const catalog = await loadEntityCatalog(db);
  return { dict: buildDictionary(catalog), catalog };
}

/** Replace automatic associations of one article (MANUAL_VERIFIED rows are never touched). */
export async function applyAssociations(
  db: Db,
  articleId: string,
  result: AssociationResult,
  champIds: Map<ChampionshipCode, string>,
): Promise<void> {
  const auto = { articleId, method: { in: ["AUTO_ENTITY", "SOURCE_METADATA"] as ("AUTO_ENTITY" | "SOURCE_METADATA")[] } };
  const manual = await db.$transaction([
    db.articleDriver.findMany({ where: { articleId, method: "MANUAL_VERIFIED" }, select: { driverId: true } }),
    db.articleTeam.findMany({ where: { articleId, method: "MANUAL_VERIFIED" }, select: { teamId: true } }),
    db.articleMeeting.findMany({ where: { articleId, method: "MANUAL_VERIFIED" }, select: { meetingId: true } }),
    db.articleChampionship.findMany({ where: { articleId, method: "MANUAL_VERIFIED" }, select: { championshipId: true } }),
  ]);
  const [mD, mT, mM, mC] = [
    new Set(manual[0].map((x) => x.driverId)),
    new Set(manual[1].map((x) => x.teamId)),
    new Set(manual[2].map((x) => x.meetingId)),
    new Set(manual[3].map((x) => x.championshipId)),
  ];
  await db.$transaction([
    db.articleDriver.deleteMany({ where: auto }),
    db.articleTeam.deleteMany({ where: auto }),
    db.articleMeeting.deleteMany({ where: auto }),
    db.articleChampionship.deleteMany({ where: auto }),
    db.articleDriver.createMany({
      data: result.drivers.filter((d) => !mD.has(d.id)).map((d) => ({ articleId, driverId: d.id, confidence: d.confidence, isPrimary: d.isPrimary, method: d.method })),
      skipDuplicates: true,
    }),
    db.articleTeam.createMany({
      data: result.teams.filter((t) => !mT.has(t.id)).map((t) => ({ articleId, teamId: t.id, confidence: t.confidence, isPrimary: t.isPrimary, method: t.method })),
      skipDuplicates: true,
    }),
    db.articleMeeting.createMany({
      data: result.meetings.filter((m) => !mM.has(m.id)).map((m) => ({ articleId, meetingId: m.id, confidence: m.confidence, method: m.method })),
      skipDuplicates: true,
    }),
    db.articleChampionship.createMany({
      data: result.championships
        .map((c) => ({ championshipId: champIds.get(c.code), c }))
        .filter((x): x is { championshipId: string; c: (typeof result.championships)[number] } => !!x.championshipId && !mC.has(x.championshipId))
        .map(({ championshipId, c }) => ({ articleId, championshipId, confidence: c.confidence, method: c.method })),
      skipDuplicates: true,
    }),
    db.newsArticle.update({ where: { id: articleId }, data: { seasonYear: result.seasonYear } }),
  ]);
}

/**
 * Re-run entity association for recent articles (e.g. after the motorsport tables were (re)populated).
 * Idempotent; preserves MANUAL_VERIFIED associations.
 */
export async function reassociateRecent(opts: { days?: number; db?: Db } = {}): Promise<{ articles: number; withEntities: number }> {
  const db = opts.db ?? defaultDb;
  const days = opts.days ?? 60;
  const since = new Date(Date.now() - days * 86400_000);
  const [{ dict }, champIds] = await Promise.all([loadDictionary(db), ensureChampionships(db)]);
  let cursor: string | undefined;
  let articles = 0;
  let withEntities = 0;
  for (;;) {
    const batch = await db.newsArticle.findMany({
      where: { publishedAt: { gte: since } },
      select: { id: true, title: true, excerpt: true, publishedAt: true, source: { select: { championshipHint: true } } },
      orderBy: { id: "asc" },
      take: 200,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    if (batch.length === 0) break;
    for (const a of batch) {
      const result = associateArticle(dict, {
        title: a.title,
        excerpt: a.excerpt,
        publishedAt: a.publishedAt,
        championshipHint: (a.source.championshipHint as ChampionshipCode | null) ?? null,
      });
      await applyAssociations(db, a.id, result, champIds);
      articles++;
      if (result.drivers.length + result.teams.length + result.meetings.length > 0) withEntities++;
    }
    cursor = batch[batch.length - 1].id;
  }
  logger.info("news.reassociate", { articles, withEntities, days });
  return { articles, withEntities };
}
