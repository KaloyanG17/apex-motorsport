/**
 * Seed entry point (npm run db:seed). Owned by Backend agent.
 * Each feature exposes an idempotent seed function; this file only orchestrates.
 * Order matters: championships → motorsport reference data → news sources.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  // Championships are fixed reference data (not fixtures).
  for (const c of [
    { code: "F1" as const, name: "FIA Formula One World Championship", shortName: "Formula 1" },
    { code: "F2" as const, name: "FIA Formula 2 Championship", shortName: "Formula 2" },
    { code: "F3" as const, name: "FIA Formula 3 Championship", shortName: "Formula 3" },
  ]) {
    await db.championship.upsert({ where: { code: c.code }, update: c, create: c });
  }
  console.log("[seed] championships ok");

  // Feature seeds are loaded dynamically so a missing/in-progress feature doesn't break the base seed.
  const steps: [string, string, string][] = [
    ["motorsport", "../src/features/motorsport/sync/seed", "seedMotorsport"],
    ["news sources", "../src/features/news/sync/seed", "seedNewsSources"],
    ["3d assets", "../src/features/three/seed", "seedThreeAssets"],
  ];
  for (const [label, path, fn] of steps) {
    try {
      const mod = (await import(path)) as Record<string, (db: PrismaClient) => Promise<void>>;
      if (typeof mod[fn] !== "function") throw new Error(`${fn} not exported`);
      await mod[fn](db);
      console.log(`[seed] ${label} ok`);
    } catch (e) {
      console.warn(`[seed] ${label} skipped: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
