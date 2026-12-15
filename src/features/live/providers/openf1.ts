import "server-only";
import { ProviderError, type ProviderBase } from "@/contracts/providers";
import { cached } from "@/server/cache";
import { env } from "@/server/env";
import { fetchJson } from "@/server/http";
import { logger } from "@/server/logger";
import type { z } from "zod";
import {
  CarDataSchema,
  DriverSchema,
  IntervalSchema,
  LapSchema,
  LocationSchema,
  MeetingSchema,
  parseRows,
  PitSchema,
  PositionSchema,
  RaceControlSchema,
  SessionResultSchema,
  SessionSchema,
  StintSchema,
  WeatherSchema,
} from "./openf1-schemas";

export * from "./openf1-schemas";

/**
 * OpenF1 adapter (https://openf1.org) — unofficial, not affiliated with Formula 1.
 *
 * Verified behaviour (Dec 2026):
 *  - Free tier: historical data only (2023→), no auth. Limits: 3 req/s AND 30 req/min (we observed a 429
 *    on the 5th back-to-back request). Sponsor tier (paid) doubles limits and unlocks real-time data
 *    (REST/MQTT/WebSocket); data is "live" from 30 min before to 30 min after a session.
 *  - Filters are raw query params with comparison operators in the KEY: `date>=2026-12-06T13:56:55Z`,
 *    `lap_number<=3`. `session_key=latest` / `meeting_key=latest` select the newest session/meeting
 *    (other filters then further narrow it, so `session_key=latest&session_type=Qualifying` may be empty).
 *  - Empty results return HTTP 404 `{"detail":"No results found."}` → we map that to `[]`.
 *  - Sizes for one race: intervals ≈ 3.7 MB (26k rows), laps ≈ 0.55 MB, position ≈ 70 kB → we window
 *    `intervals` by date and cache historical sessions for hours.
 *  - 2026: `car_data.drs` is null (DRS replaced by active aero); `pit_duration` deprecated → `lane_duration`.
 *
 * Optional auth for real-time: set OPENF1_ACCESS_TOKEN (OAuth2 bearer token from a paid OpenF1 account).
 */
export const openf1Provider: ProviderBase = {
  id: "openf1",
  displayName: "OpenF1",
  capabilities: { championships: ["F1"], liveTiming: true, telemetry: true },
  licenceNote:
    "OpenF1 (openf1.org) — unofficial community API, not affiliated with Formula 1. Historical data free; real-time data requires a paid OpenF1 account.",
};

const PROVIDER = "openf1";

// ───────────── rate limiting: sliding windows well under the published limits ─────────────

const token = () => process.env.OPENF1_ACCESS_TOKEN?.trim() || null;
const limits = () => (token() ? { perSecond: 4, perMinute: 50 } : { perSecond: 2, perMinute: 25 });

const g = globalThis as unknown as { __of1Calls?: number[]; __of1Cooldown?: number; __of1Inflight?: Map<string, Promise<unknown>> };
g.__of1Calls ??= [];
g.__of1Cooldown ??= 0;
g.__of1Inflight ??= new Map();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let queue: Promise<void> = Promise.resolve();
/** Serialises callers and waits until a request slot is free in both windows (+ any 429 cooldown). */
function acquireSlot(): Promise<void> {
  const run = async () => {
    for (;;) {
      const now = Date.now();
      const calls = (g.__of1Calls = g.__of1Calls!.filter((c) => now - c < 60_000));
      const { perSecond, perMinute } = limits();
      const lastSecond = calls.filter((c) => now - c < 1000);
      let wait = Math.max(0, g.__of1Cooldown! - now);
      if (lastSecond.length >= perSecond) wait = Math.max(wait, lastSecond[0] + 1000 - now);
      if (calls.length >= perMinute) wait = Math.max(wait, calls[0] + 60_000 - now);
      if (wait <= 0) {
        calls.push(now);
        return;
      }
      await sleep(wait + 25);
    }
  };
  const p = queue.then(run);
  queue = p.catch(() => undefined);
  return p;
}

export type Query = Record<string, string | number | boolean | null | undefined>;

/** Builds `?a=1&date>=...` — operator stays in the key, values are encoded (so `+` in offsets survives). */
export function buildQuery(q: Query): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(q)) {
    if (v == null) continue;
    parts.push(`${k}=${encodeURIComponent(String(v))}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

async function rawGet(endpoint: string, q: Query, signal?: AbortSignal): Promise<unknown> {
  const url = `${env().OPENF1_BASE_URL.replace(/\/$/, "")}/${endpoint}${buildQuery(q)}`;
  // de-duplicate identical concurrent requests (many clients / components asking at once)
  const inflight = g.__of1Inflight!.get(url);
  if (inflight) return inflight;
  const p = (async () => {
    await acquireSlot();
    try {
      const tk = token();
      return await fetchJson<unknown>(url, {
        provider: PROVIDER,
        minIntervalMs: 350,
        timeoutMs: 20_000,
        retries: 2,
        headers: { Accept: "application/json", ...(tk ? { Authorization: `Bearer ${tk}` } : {}) },
        signal,
      });
    } catch (e) {
      if (e instanceof ProviderError && e.status === 404) return []; // "No results found."
      if (e instanceof ProviderError && e.status === 429) {
        g.__of1Cooldown = Date.now() + 20_000;
        logger.warn("openf1 rate limited — cooling down 20s", { endpoint });
      }
      throw e;
    }
  })();
  g.__of1Inflight!.set(url, p);
  try {
    return await p;
  } finally {
    g.__of1Inflight!.delete(url);
  }
}

export interface GetOptions {
  /** cache TTL seconds; 0 disables caching */
  ttl: number;
  signal?: AbortSignal;
}

async function get<T>(endpoint: string, schema: z.ZodType<T>, q: Query, opts: GetOptions): Promise<T[]> {
  const load = async () => parseRows(schema, await rawGet(endpoint, q, opts.signal));
  if (opts.ttl <= 0) return load();
  return cached(`live:of1:${endpoint}${buildQuery(q)}`, opts.ttl, load);
}

/** ISO in UTC with Z (OpenF1 parses it with dateutil). */
export const iso = (d: Date | number | string) => new Date(d).toISOString();

export const TTL = {
  /** finished session data never changes (except stop_duration back-fill within hours) */
  historical: 6 * 3600,
  catalogue: 3600,
  recentCatalogue: 120,
  live: 0,
};

export const of1 = {
  sessions: (q: Query, o: GetOptions) => get("sessions", SessionSchema, q, o),
  meetings: (q: Query, o: GetOptions) => get("meetings", MeetingSchema, q, o),
  drivers: (q: Query, o: GetOptions) => get("drivers", DriverSchema, q, o),
  position: (q: Query, o: GetOptions) => get("position", PositionSchema, q, o),
  intervals: (q: Query, o: GetOptions) => get("intervals", IntervalSchema, q, o),
  laps: (q: Query, o: GetOptions) => get("laps", LapSchema, q, o),
  stints: (q: Query, o: GetOptions) => get("stints", StintSchema, q, o),
  pit: (q: Query, o: GetOptions) => get("pit", PitSchema, q, o),
  raceControl: (q: Query, o: GetOptions) => get("race_control", RaceControlSchema, q, o),
  weather: (q: Query, o: GetOptions) => get("weather", WeatherSchema, q, o),
  sessionResult: (q: Query, o: GetOptions) => get("session_result", SessionResultSchema, q, o),
  carData: (q: Query, o: GetOptions) => get("car_data", CarDataSchema, q, o),
  location: (q: Query, o: GetOptions) => get("location", LocationSchema, q, o),
};
