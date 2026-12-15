/**
 * Test-only Prisma client (QA). Independent from `@/server/db` so tests don't depend on
 * server-only/env wiring. Loads `.env` so DATABASE_URL / AUTH_SECRET / INGEST_TOKEN are present.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

const g = globalThis as unknown as { __qaPrisma?: PrismaClient };

export function testDb(): PrismaClient {
  if (g.__qaPrisma) return g.__qaPrisma;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set — integration tests need the dev DB (.env)");
  g.__qaPrisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  return g.__qaPrisma;
}

/** Unique, sortable prefix for one test file run, e.g. "qa-k3x9a-". Every row a test creates uses it. */
export function qaPrefix(tag: string): string {
  return `qa-${tag}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}-`;
}

/** A season year that cannot collide with real data (2900..2999 + randomness). */
export function qaYear(): number {
  return 2900 + Math.floor(Math.random() * 99);
}

export function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/** Ensure a Championship row exists (never deleted by tests — it is shared reference data). */
export async function ensureChampionship(code: "F1" | "F2" | "F3") {
  const db = testDb();
  return db.championship.upsert({
    where: { code },
    update: {},
    create: { code, name: `Formula ${code.slice(1)}`, shortName: code },
  });
}

/** Creates a season with a random far-future year; returns it. Caller deletes via cleanupSeason. */
export async function createQaSeason(code: "F1" | "F2" | "F3") {
  const db = testDb();
  const champ = await ensureChampionship(code);
  for (let i = 0; i < 10; i++) {
    try {
      return await db.season.create({ data: { championshipId: champ.id, year: qaYear() } });
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
    }
  }
  throw new Error("could not allocate a QA season year");
}

export async function canReachDb(): Promise<boolean> {
  try {
    await testDb().$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
