/**
 * Apex Motorsport background worker.
 *
 *   npm run worker            (= tsx scripts/worker.ts)
 *   npx tsx scripts/worker.ts --once        run every job once and exit (cron / CI friendly)
 *
 * Jobs:
 *   news:ingestion      every 10 min → runNewsIngestion()   from @/features/news/server
 *   motorsport:sync     every 6 h    → runMotorsportSync()  from @/features/motorsport/server
 *
 * Each feature module is dynamically imported, so a missing/broken feature logs a warning
 * (and records lastError in ProviderSync) instead of crashing the worker.
 *
 * `server-only` outside Next.js: the package's default export throws when imported outside a
 * React Server environment. Instead of requiring `tsx --conditions=react-server` (which would also
 * flip React & friends to their server builds), we install a synchronous Node module hook
 * (`module.registerHooks`, Node ≥ 22.15) that resolves only the bare specifier "server-only" to
 * its own no-op `empty.js` — the exact file Next uses under the react-server condition.
 * The hook is installed BEFORE any app module is imported (all app imports below are dynamic).
 * Equivalent alternative: `tsx --conditions=react-server scripts/worker.ts`.
 */
import "dotenv/config";
import * as nodeModule from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

// ── server-only shim ────────────────────────────────────────────────────────
const SERVER_ONLY_EMPTY = pathToFileURL(path.resolve(process.cwd(), "node_modules/server-only/empty.js")).href;
type ResolveFn = (specifier: string, context: unknown) => { url: string; shortCircuit?: boolean };
const registerHooks = (nodeModule as unknown as { registerHooks?: (h: { resolve: (s: string, c: unknown, next: ResolveFn) => unknown }) => void })
  .registerHooks;
if (typeof registerHooks === "function") {
  registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "server-only") return { url: SERVER_ONLY_EMPTY, shortCircuit: true };
      return next(specifier, context);
    },
  });
} else {
  console.warn("[worker] module.registerHooks unavailable (Node < 22.15); run with: tsx --conditions=react-server scripts/worker.ts");
}

// ── jobs ────────────────────────────────────────────────────────────────────
interface JobResult {
  items: number;
  /** non-fatal per-item errors reported by the job */
  errors: string[];
  summary: Record<string, unknown>;
}

interface Job {
  provider: string;
  job: string;
  intervalMs: number;
  run(): Promise<JobResult>;
}

const MIN = 60_000;
const once = process.argv.includes("--once");

// Specifiers held in variables so TypeScript doesn't require the modules to exist at compile time;
// tsx still resolves the "@/…" tsconfig paths at runtime.
const NEWS_MODULE: string = "@/features/news/server";
const MOTORSPORT_MODULE: string = "@/features/motorsport/server";

class FeatureMissingError extends Error {}

async function loadFn<F>(spec: string, name: string): Promise<F> {
  let mod: Record<string, unknown>;
  try {
    mod = (await import(spec)) as Record<string, unknown>;
  } catch (e) {
    // Full reason goes to the log only; the stored lastError (shown by /api/health) stays path-free.
    console.warn(`[worker] import ${spec} failed:`, e instanceof Error ? e.message.split("\n")[0] : String(e));
    throw new FeatureMissingError(`feature module ${spec} is not available`);
  }
  const fn = mod[name];
  if (typeof fn !== "function") throw new FeatureMissingError(`${spec} does not export ${name}()`);
  return fn as F;
}

/** Sums numeric counters in an unknown report shape (SyncReport isn't in the shared contracts yet). */
function countItems(report: unknown): number {
  if (!report || typeof report !== "object") return 0;
  let n = 0;
  for (const [k, v] of Object.entries(report)) {
    if (typeof v === "number" && /inserted|upserted|updated|created|items|count|rows|written|synced/i.test(k)) n += v;
    else if (v && typeof v === "object" && !Array.isArray(v)) n += countItems(v);
  }
  return n;
}

function errorsOf(report: unknown): string[] {
  const errs = (report as { errors?: unknown } | null)?.errors;
  return Array.isArray(errs) ? errs.map(String) : [];
}

const jobs: Job[] = [
  {
    provider: "news",
    job: "ingestion",
    intervalMs: 10 * MIN,
    async run() {
      const fn = await loadFn<() => Promise<{ sources: number; inserted: number; duplicates: number; errors: string[] }>>(NEWS_MODULE, "runNewsIngestion");
      const r = await fn();
      return { items: r.inserted, errors: r.errors ?? [], summary: { sources: r.sources, inserted: r.inserted, duplicates: r.duplicates } };
    },
  },
  {
    provider: "motorsport",
    job: "sync",
    intervalMs: 6 * 60 * MIN,
    async run() {
      const fn = await loadFn<(opts?: { seasons?: number[] }) => Promise<unknown>>(MOTORSPORT_MODULE, "runMotorsportSync");
      const r = await fn();
      // New/changed drivers, teams or meetings → re-tag recent news so associations stay correct.
      try {
        const reassociate = await loadFn<(o: { days: number }) => Promise<unknown>>(NEWS_MODULE, "reassociateRecent");
        await reassociate({ days: 60 });
      } catch (e) {
        console.warn("[worker] news reassociation after motorsport sync failed:", e instanceof Error ? e.message : e);
      }
      return { items: countItems(r), errors: errorsOf(r), summary: { report: r } };
    },
  },
];

async function main() {
  const [{ db }, { logger }] = await Promise.all([import("@/server/db"), import("@/server/logger")]);

  const running = new Set<string>();
  const timers: NodeJS.Timeout[] = [];
  let stopping = false;

  async function record(job: Job, data: { lastRunAt: Date; lastOkAt?: Date; lastError: string | null; itemsLastRun: number }) {
    try {
      await db.providerSync.upsert({
        where: { provider_job: { provider: job.provider, job: job.job } },
        create: { provider: job.provider, job: job.job, ...data },
        update: data,
      });
    } catch (e) {
      logger.error("worker.record failed", { provider: job.provider, job: job.job, err: e instanceof Error ? e.message : String(e) });
    }
  }

  async function execute(job: Job): Promise<void> {
    const id = `${job.provider}:${job.job}`;
    if (stopping) return;
    if (running.has(id)) {
      logger.warn("worker.skip: previous run still in progress", { job: id });
      return;
    }
    running.add(id);
    const startedAt = new Date();
    logger.info("worker.start", { job: id });
    try {
      const r = await job.run();
      const lastError = r.errors.length ? `${r.errors.length} item error(s): ${r.errors.slice(0, 3).join(" | ")}`.slice(0, 2000) : null;
      await record(job, { lastRunAt: startedAt, lastOkAt: new Date(), lastError, itemsLastRun: r.items });
      logger.info("worker.done", { job: id, ms: Date.now() - startedAt.getTime(), items: r.items, errors: r.errors.length, ...r.summary });
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).slice(0, 2000);
      if (e instanceof FeatureMissingError) logger.warn("worker.feature unavailable", { job: id, reason: msg });
      else logger.error("worker.failed", { job: id, err: e instanceof Error ? e.stack : msg });
      await record(job, { lastRunAt: startedAt, lastError: msg, itemsLastRun: 0 });
    } finally {
      running.delete(id);
    }
  }

  async function shutdown(signal: string) {
    if (stopping) {
      logger.warn("worker.force exit", { signal });
      process.exit(1);
    }
    stopping = true;
    timers.forEach(clearInterval);
    logger.info("worker.stopping", { signal, waitingFor: [...running] });
    const deadline = Date.now() + 30_000;
    while (running.size > 0 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 250));
    await db.$disconnect().catch(() => undefined);
    logger.info("worker.stopped");
    process.exit(0);
  }
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  logger.info("worker.boot", { once, jobs: jobs.map((j) => ({ job: `${j.provider}:${j.job}`, everyMin: j.intervalMs / MIN })) });

  if (once) {
    for (const job of jobs) await execute(job);
    await db.$disconnect();
    return;
  }

  // Run each job immediately (sequentially, to be gentle on providers), then on its own interval.
  for (const job of jobs) {
    timers.push(setInterval(() => void execute(job), job.intervalMs));
  }
  for (const job of jobs) await execute(job);
}

main().catch((e) => {
  console.error("[worker] fatal", e instanceof Error ? e.message : String(e));
  process.exit(1);
});
