import "server-only";
import type { LiveSessionState, TelemetryLap } from "@/contracts/live";
import { logger } from "@/server/logger";
import { LIVE_FRESHNESS_MS } from "../lib/normalise";
import type { CircuitLayout, DriverSessionSnapshot, LiveSessionView, LiveStatus, SessionDriver, SessionSummary } from "../lib/types";
import { getCircuitLayoutImpl } from "./layout";
import { driverIdentity } from "./drivers";
import { getInWindowState } from "./hub";
import { getHistoricalState, getMeeting, getSessionDrivers as getDriversImpl, getSessionMeta, getTelemetryLapImpl, inLiveWindow, listRecentSessions as listImpl } from "./sessions";

export type { CircuitLayout, DriverSessionSnapshot, LiveSessionView, LiveStatus, SessionDriver, SessionSummary } from "../lib/types";
export { subscribe as subscribeToSession } from "./hub";

function unavailable(sessionKey: string, reason: string): LiveSessionView {
  return {
    sessionKey,
    meetingName: "",
    sessionName: "",
    mode: "UNAVAILABLE",
    status: reason,
    lap: null,
    totalLaps: null,
    timing: [],
    raceControl: [],
    weather: null,
    provenance: { source: "openf1", updatedAt: null, isFixture: false },
    insights: null,
  };
}

/**
 * State for one OpenF1 session. In-window sessions go through the shared live hub (fresh polling);
 * everything else is served from the cached historical bundle. Mode is ALWAYS computed from data freshness.
 * Throws ProviderError when OpenF1 is unreachable (route handlers map it to UPSTREAM_UNAVAILABLE).
 */
export async function getSessionState(sessionKey: string): Promise<LiveSessionView> {
  const session = await getSessionMeta(sessionKey);
  if (!session) return unavailable(sessionKey, "Session not found");
  if (inLiveWindow(session)) return getInWindowState(session);
  return getHistoricalState(session);
}

/** Latest session; if it has no data yet (and isn't live), falls back to the most recent session that does. */
export async function getLatestSessionState(): Promise<LiveSessionView> {
  const latest = await getSessionMeta("latest");
  if (latest) {
    const state = await getSessionState(String(latest.session_key));
    if (state.mode !== "UNAVAILABLE" || inLiveWindow(latest)) return state;
  }
  const recent = await listImpl(4);
  for (const s of recent) {
    if (latest && s.sessionKey === String(latest.session_key)) continue;
    const state = await getSessionState(s.sessionKey);
    if (state.mode !== "UNAVAILABLE") return state;
  }
  return unavailable("latest", "No recent F1 session data available");
}

/** Lightweight status for the nav live indicator. */
export async function getLiveStatus(): Promise<LiveStatus> {
  const latest = await getSessionMeta("latest");
  if (!latest) return { mode: "UNAVAILABLE", sessionKey: null, sessionName: null, meetingName: null, startsAt: null, dataAsOf: null };
  let mode: LiveSessionState["mode"] = "HISTORICAL";
  let dataAsOf: string | null = null;
  if (inLiveWindow(latest)) {
    try {
      const s = await getInWindowState(latest);
      mode = s.mode;
      dataAsOf = s.insights?.newestDataAt ?? null;
    } catch (e) {
      logger.warn("live status: in-window state failed", { err: String(e) });
      mode = "UNAVAILABLE";
    }
  }
  const meeting = await getMeeting(latest.meeting_key).catch(() => null);
  const meetingName = meeting?.meeting_name ?? latest.location;
  return { mode, sessionKey: String(latest.session_key), sessionName: latest.session_name, meetingName, startsAt: latest.date_start, dataAsOf };
}

/**
 * Re-applies the 60 s freshness rule to a (possibly cached) status: a LIVE status whose newest data point
 * is ≥ 60 s old is downgraded to HISTORICAL, so a cache can never make LIVE outlive data freshness.
 */
export function enforceStatusFreshness(s: LiveStatus, now = Date.now()): LiveStatus {
  if (s.mode !== "LIVE") return s;
  const asOf = s.dataAsOf ? Date.parse(s.dataAsOf) : NaN;
  return Number.isFinite(asOf) && now - asOf < LIVE_FRESHNESS_MS ? s : { ...s, mode: "HISTORICAL" };
}

export async function getTelemetryLap(sessionKey: string, driverNumber: number, lap?: number): Promise<TelemetryLap | null> {
  return getTelemetryLapImpl(sessionKey, driverNumber, lap);
}

export async function getCircuitLayout(circuitSlug: string): Promise<CircuitLayout | null> {
  return getCircuitLayoutImpl(circuitSlug);
}

/** The driver's row in the latest session with data (matched by resolved slug, else by car number). */
export async function getDriverSessionSnapshot(driverSlug: string): Promise<DriverSessionSnapshot | null> {
  const state = await getLatestSessionState().catch((e) => {
    logger.warn("live: snapshot state failed", { err: String(e) });
    return null;
  });
  if (!state || state.mode === "UNAVAILABLE") return null;
  let row = state.timing.find((r) => r.driverSlug === driverSlug);
  if (!row) {
    const id = await driverIdentity(driverSlug);
    if (id) row = state.timing.find((r) => id.numbers.includes(r.driverNumber) && (!id.code || !r.code || r.code === id.code));
  }
  if (!row) return null;
  return { ...row, sessionName: `${state.meetingName} · ${state.sessionName}`, mode: state.mode };
}

export async function listRecentSessions(limit = 20): Promise<SessionSummary[]> {
  return listImpl(limit);
}

export async function getSessionDrivers(sessionKey: string): Promise<SessionDriver[]> {
  return getDriversImpl(sessionKey);
}

export { getSessionMeta, inLiveWindow };
