import { connection } from "next/server";
import { ok, handle } from "@/server/api";
import { db } from "@/server/db";
import { cache } from "@/server/cache";
import { env } from "@/server/env";
import { logger } from "@/server/logger";

/**
 * GET /api/health — liveness/readiness. 200 when the DB answers, 503 otherwise.
 * Never exposes secrets or connection strings.
 */
export const GET = handle(async () => {
  await connection(); // always evaluate at request time (Cache Components would otherwise prerender this)
  const started = Date.now();

  let dbOk = false;
  let dbLatencyMs: number | null = null;
  try {
    await db.$queryRaw`SELECT 1`;
    dbOk = true;
    dbLatencyMs = Date.now() - started;
  } catch (e) {
    logger.error("health.db failed", { err: e instanceof Error ? e.message : String(e) });
  }

  const cacheMode: "redis" | "memory" = env().REDIS_URL ? "redis" : "memory";
  let cacheOk = false;
  try {
    const key = `health:probe:${process.pid}`;
    await cache().set(key, started, 10);
    cacheOk = (await cache().get<number>(key)) === started;
  } catch {
    cacheOk = false;
  }

  const syncs = dbOk
    ? (
        await db.providerSync.findMany({ orderBy: [{ lastRunAt: { sort: "desc", nulls: "last" } }], take: 50 }).catch(() => [])
      ).map((s) => ({
        provider: s.provider,
        job: s.job,
        lastRunAt: s.lastRunAt?.toISOString() ?? null,
        lastOkAt: s.lastOkAt?.toISOString() ?? null,
        lastError: s.lastError,
        itemsLastRun: s.itemsLastRun,
        healthy: s.lastError === null && s.lastOkAt !== null,
      }))
    : [];

  const status = dbOk ? (cacheOk && syncs.every((s) => s.healthy) ? "ok" : "degraded") : "down";
  return ok(
    {
      status,
      time: new Date().toISOString(),
      db: { ok: dbOk, latencyMs: dbLatencyMs },
      cache: { mode: cacheMode, ok: cacheOk },
      syncs,
    },
    undefined,
    { status: dbOk ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
});
