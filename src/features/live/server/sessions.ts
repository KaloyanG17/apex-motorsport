import "server-only";
import type { TelemetryLap } from "@/contracts/live";
import { cached } from "@/server/cache";
import { logger } from "@/server/logger";
import { iso, of1, TTL, type OF1Lap, type OF1Meeting, type OF1Session } from "../providers/openf1";
import {
  buildSessionState,
  isRaceLike,
  LIVE_END_GRACE_MS,
  mergeTelemetry,
  pickFastestLap,
  type SessionBundle,
} from "../lib/normalise";
import type { LiveSessionView, SessionDriver, SessionSummary } from "../lib/types";
import { resolveDriverSlugs } from "./drivers";

/** In the provider's live window (OpenF1: from 30 min before start to 30 min after end). */
export function inLiveWindow(s: Pick<OF1Session, "date_start" | "date_end">, now = new Date()): boolean {
  const n = now.getTime();
  return n >= Date.parse(s.date_start) - 30 * 60_000 && n <= Date.parse(s.date_end) + LIVE_END_GRACE_MS;
}

/** How long a historical bundle may be cached: settled sessions for hours, freshly finished ones briefly. */
function historicalTtl(s: OF1Session, now = new Date()): number {
  const sinceEnd = now.getTime() - Date.parse(s.date_end);
  if (sinceEnd > 6 * 3600_000) return TTL.historical;
  if (sinceEnd > 0) return 300;
  return 60;
}

export async function getSessionMeta(sessionKey: string): Promise<OF1Session | null> {
  const key = sessionKey === "latest" ? "latest" : Number(sessionKey);
  if (key !== "latest" && !Number.isInteger(key)) return null;
  const rows = await of1.sessions({ session_key: key }, { ttl: key === "latest" ? 60 : TTL.catalogue });
  return rows[0] ?? null;
}

export async function getMeeting(meetingKey: number): Promise<OF1Meeting | null> {
  const rows = await of1.meetings({ meeting_key: meetingKey }, { ttl: TTL.historical });
  return rows[0] ?? null;
}

async function yearCatalogue(year: number) {
  const ttl = year >= new Date().getUTCFullYear() ? TTL.recentCatalogue * 5 : TTL.historical;
  const [sessions, meetings] = await Promise.all([of1.sessions({ year }, { ttl }), of1.meetings({ year }, { ttl })]);
  return { sessions, meetings };
}

function toSummary(s: OF1Session, meetings: OF1Meeting[]): SessionSummary {
  return {
    sessionKey: String(s.session_key),
    sessionName: s.session_name,
    sessionType: s.session_type,
    meetingKey: s.meeting_key,
    meetingName: meetings.find((m) => m.meeting_key === s.meeting_key)?.meeting_name ?? null,
    circuitKey: s.circuit_key,
    circuitShortName: s.circuit_short_name,
    location: s.location,
    countryName: s.country_name,
    dateStart: s.date_start,
    dateEnd: s.date_end,
    year: s.year,
  };
}

/** Sessions that have started (newest first), current + previous season. */
export async function listRecentSessions(limit = 20, now = new Date()): Promise<SessionSummary[]> {
  const year = now.getUTCFullYear();
  const out: SessionSummary[] = [];
  for (const y of [year, year - 1]) {
    const { sessions, meetings } = await yearCatalogue(y);
    const started = sessions
      .filter((s) => !s.is_cancelled && Date.parse(s.date_start) <= now.getTime())
      .sort((a, b) => b.date_start.localeCompare(a.date_start))
      .map((s) => toSummary(s, meetings));
    out.push(...started);
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}

/** All sessions at a circuit in the given years, newest first (used by layout derivation). */
export async function sessionsAtCircuit(circuitKey: number, years: number[]): Promise<OF1Session[]> {
  const all: OF1Session[] = [];
  for (const y of years) {
    const { sessions } = await yearCatalogue(y);
    all.push(...sessions.filter((s) => s.circuit_key === circuitKey && !s.is_cancelled));
  }
  return all.sort((a, b) => b.date_start.localeCompare(a.date_start));
}

export async function getSessionDrivers(sessionKey: string): Promise<SessionDriver[]> {
  const session = await getSessionMeta(sessionKey);
  if (!session) return [];
  const ttl = inLiveWindow(session) ? 300 : TTL.historical;
  const drivers = await of1.drivers({ session_key: session.session_key }, { ttl });
  const slugs = await resolveDriverSlugs(
    session.year,
    drivers.map((d) => ({ driverNumber: d.driver_number, acronym: d.name_acronym })),
  );
  return drivers
    .map((d) => ({
      driverNumber: d.driver_number,
      code: d.name_acronym,
      fullName: d.full_name,
      teamName: d.team_name,
      teamColor: d.team_colour ? `#${d.team_colour.replace(/^#/, "")}` : null,
      headshotUrl: d.headshot_url,
      driverSlug: slugs.get(d.driver_number) ?? null,
    }))
    .sort((a, b) => a.driverNumber - b.driverNumber);
}

/** Full (non-incremental) bundle for a session. `ttl` 0 ⇒ bypass cache. */
export async function fetchBundle(session: OF1Session, ttl: number): Promise<SessionBundle> {
  const sk = session.session_key;
  const o = { ttl };
  const [meeting, drivers, positions, laps, stints, pits, raceControl, weather] = await Promise.all([
    getMeeting(session.meeting_key),
    of1.drivers({ session_key: sk }, o),
    of1.position({ session_key: sk }, o),
    of1.laps({ session_key: sk }, o),
    of1.stints({ session_key: sk }, o),
    of1.pit({ session_key: sk }, o),
    of1.raceControl({ session_key: sk }, o),
    of1.weather({ session_key: sk }, o),
  ]);
  // intervals is huge (≈3.7 MB per race) — only the tail matters for "latest gap per driver".
  let intervals: SessionBundle["intervals"] = [];
  if (isRaceLike(session) && positions.length) {
    const last = positions.reduce((m, p) => (p.date > m ? p.date : m), positions[0].date);
    const from = iso(Date.parse(last) - 3 * 60_000);
    intervals = await of1.intervals({ session_key: sk, "date>": from }, o);
  }
  return { session, meeting, drivers, positions, intervals, laps, stints, pits, raceControl, weather, results: [] };
}

export async function stateFromBundle(bundle: SessionBundle, fetchedAt: Date, now = new Date()): Promise<LiveSessionView> {
  const slugs = await resolveDriverSlugs(
    bundle.session.year,
    bundle.drivers.map((d) => ({ driverNumber: d.driver_number, acronym: d.name_acronym })),
  );
  return buildSessionState(bundle, { now, fetchedAt, slugByNumber: slugs });
}

/** Historical (or out-of-window) state; cached per session. Mode is recomputed against `now` on every call. */
export async function getHistoricalState(session: OF1Session, now = new Date()): Promise<LiveSessionView> {
  const ttl = historicalTtl(session, now);
  const { bundle, fetchedAt } = await cached(`live:bundle:${session.session_key}`, ttl, async () => ({
    bundle: await fetchBundle(session, ttl),
    fetchedAt: new Date().toISOString(),
  }));
  return stateFromBundle(bundle, new Date(fetchedAt), now);
}

// ───────────── telemetry ─────────────

export async function getTelemetryLapImpl(sessionKey: string, driverNumber: number, lapNumber?: number): Promise<TelemetryLap | null> {
  const session = await getSessionMeta(sessionKey);
  if (!session) return null;
  const live = inLiveWindow(session);
  const ttl = live ? 10 : TTL.historical;
  const laps = await of1.laps({ session_key: session.session_key, driver_number: driverNumber }, { ttl });
  let lap: OF1Lap | null;
  if (lapNumber != null) lap = laps.find((l) => l.lap_number === lapNumber) ?? null;
  else lap = pickFastestLap(laps);
  if (!lap?.date_start) return null;

  const start = Date.parse(lap.date_start);
  let end: number;
  if (lap.lap_duration != null) end = start + lap.lap_duration * 1000;
  else {
    const next = laps.find((l) => l.lap_number === lap!.lap_number + 1)?.date_start;
    end = next ? Date.parse(next) : Math.min(Date.now(), start + 180_000);
  }
  const window = { session_key: session.session_key, driver_number: driverNumber, "date>=": iso(start), "date<=": iso(end) };
  const [location, car] = await Promise.all([of1.location(window, { ttl }), of1.carData(window, { ttl })]);
  const samples = mergeTelemetry(location, car, lap.date_start).map((m) => ({
    t: m.t, x: m.x, y: m.y, z: m.z, speedKph: m.speedKph, throttle: m.throttle, brake: m.brake, gear: m.gear, rpm: m.rpm,
  }));
  if (!samples.length) {
    logger.info("live: no telemetry samples", { sessionKey, driverNumber, lap: lap.lap_number });
    return null;
  }
  return {
    sessionKey: String(session.session_key),
    driverNumber,
    lap: lap.lap_number,
    samples,
    provenance: { source: "openf1", updatedAt: new Date().toISOString(), isFixture: false },
  };
}
