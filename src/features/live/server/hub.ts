import "server-only";
import type { LiveStreamEvent } from "@/contracts/live";
import { logger } from "@/server/logger";
import { iso, of1, TTL, type OF1Session } from "../providers/openf1";
import { isRaceLike, LIVE_FRESHNESS_MS, mergeDated, mergeLaps, type SessionBundle } from "../lib/normalise";
import type { LiveSessionView } from "../lib/types";
import { fetchBundle, inLiveWindow, stateFromBundle } from "./sessions";

/**
 * In-process live hub: ONE poller per session shared by every SSE client and every
 * getSessionState() call in this server process.
 *
 * Polling (only while the session is inside its live window):
 *   tick every 5 s — position + intervals since cursor
 *   every 2nd tick — laps (lap_number ≥ current-1, rows fill in as sectors complete) / race control since cursor (alternating)
 *   every 6th tick — stints + pit (small, full refresh)
 *   every 12th tick — weather since cursor, drivers
 * ≈ 40 req/min worst case; the provider limiter (25/min free, 50/min with token) is the hard cap — a tick
 * is skipped while the previous one is still running, so polling self-throttles under the limit.
 * Free-tier OpenF1 does not serve real-time data, so without OPENF1_ACCESS_TOKEN the state simply never
 * becomes fresh ⇒ mode stays HISTORICAL/UNAVAILABLE (never mislabelled as LIVE).
 */
const TICK_MS = 5_000;
const IDLE_STOP_MS = 60_000;

type Listener = (ev: LiveStreamEvent) => void;

class SessionTracker {
  bundle: SessionBundle | null = null;
  state: LiveSessionView | null = null;
  listeners = new Set<Listener>();
  private tick = 0;
  private busy: Promise<void> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastUsed = Date.now();
  lastRefresh = 0;
  lastError: string | null = null;

  constructor(public session: OF1Session) {}

  touch() {
    this.lastUsed = Date.now();
  }
  get idleFor() {
    return Date.now() - this.lastUsed;
  }

  /** Single-flight refresh. */
  refresh(): Promise<void> {
    if (this.busy) return this.busy;
    this.busy = this.doRefresh()
      .catch((e) => {
        this.lastError = e instanceof Error ? e.message : String(e);
        logger.warn("live hub refresh failed", { session: this.session.session_key, err: this.lastError });
        this.emit({ type: "error", message: "Live timing provider temporarily unavailable — retrying" });
      })
      .finally(() => {
        this.busy = null;
      });
    return this.busy;
  }

  private async doRefresh() {
    const s = this.session;
    const sk = s.session_key;
    const live = { ttl: TTL.live };
    if (!this.bundle) {
      this.bundle = await fetchBundle(s, TTL.live);
    } else {
      const b = this.bundle;
      const i = this.tick++;
      const maxDate = (rows: { date: string }[], fallbackMs: number) =>
        rows.length ? rows.reduce((m, r) => (r.date > m ? r.date : m), rows[0].date) : iso(Date.now() - fallbackMs);

      const [pos, ints] = await Promise.all([
        of1.position({ session_key: sk, "date>": maxDate(b.positions, 5 * 60_000) }, live),
        isRaceLike(s) ? of1.intervals({ session_key: sk, "date>": maxDate(b.intervals, 2 * 60_000) }, live) : Promise.resolve([]),
      ]);
      b.positions = mergeDated(b.positions, pos, (r) => `${r.driver_number}|${r.date}|${r.position}`);
      // only the latest interval per driver is ever used — keep the array small
      const latest = new Map<number, (typeof b.intervals)[number]>();
      for (const r of [...b.intervals, ...ints]) {
        const p = latest.get(r.driver_number);
        if (!p || r.date >= p.date) latest.set(r.driver_number, r);
      }
      b.intervals = [...latest.values()];

      if (i % 2 === 0) {
        const maxLap = Math.max(1, ...b.laps.map((l) => l.lap_number));
        b.laps = mergeLaps(b.laps, await of1.laps({ session_key: sk, "lap_number>=": maxLap - 1 }, live));
      } else {
        const rc = await of1.raceControl({ session_key: sk, "date>": maxDate(b.raceControl, 60 * 60_000) }, live);
        b.raceControl = mergeDated(b.raceControl, rc, (r) => `${r.date}|${r.message}`);
      }
      if (i % 6 === 3) {
        const [stints, pits] = await Promise.all([of1.stints({ session_key: sk }, live), of1.pit({ session_key: sk }, live)]);
        b.stints = stints;
        b.pits = pits;
      }
      if (i % 12 === 5) {
        const [w, d] = await Promise.all([
          of1.weather({ session_key: sk, "date>": maxDate(b.weather, 10 * 60_000) }, live),
          of1.drivers({ session_key: sk }, { ttl: 300 }),
        ]);
        b.weather = mergeDated(b.weather, w, (r) => r.date).slice(-20);
        if (d.length) b.drivers = d;
      }
    }
    this.lastRefresh = Date.now();
    this.lastError = null;
    this.state = await stateFromBundle(this.bundle, new Date());
    this.emit({ type: "state", data: this.state });
  }

  emit(ev: LiveStreamEvent) {
    for (const l of this.listeners) {
      try {
        l(ev);
      } catch {
        /* a broken listener must not break the others */
      }
    }
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (!this.listeners.size && this.idleFor > IDLE_STOP_MS) return this.stop();
      if (!inLiveWindow(this.session)) {
        // session over: push the final state and let clients close
        this.stop();
        if (this.state) this.emit({ type: "state", data: { ...this.state, mode: this.state.mode === "LIVE" ? "HISTORICAL" : this.state.mode } });
        return;
      }
      void this.refresh();
    }, TICK_MS);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

const g = globalThis as unknown as { __liveHub?: Map<number, SessionTracker> };
const hub = (g.__liveHub ??= new Map());

function tracker(session: OF1Session): SessionTracker {
  // garbage-collect idle trackers
  for (const [k, t] of hub) {
    if (!t.listeners.size && t.idleFor > 10 * 60_000) {
      t.stop();
      hub.delete(k);
    }
  }
  let t = hub.get(session.session_key);
  if (!t) {
    t = new SessionTracker(session);
    hub.set(session.session_key, t);
  }
  t.session = session;
  t.touch();
  return t;
}

/** Current state for an in-window session via the shared tracker (refreshes if older than one tick). */
export async function getInWindowState(session: OF1Session): Promise<LiveSessionView> {
  const t = tracker(session);
  if (!t.state || Date.now() - t.lastRefresh > TICK_MS) await t.refresh();
  if (!t.state) throw new Error(t.lastError ?? "live state unavailable");
  // Re-check freshness on read: if refreshes are failing, a previously LIVE state must not stay LIVE.
  const newest = t.state.insights?.newestDataAt ? Date.parse(t.state.insights.newestDataAt) : NaN;
  if (t.state.mode === "LIVE" && !(Date.now() - newest < LIVE_FRESHNESS_MS)) return { ...t.state, mode: "HISTORICAL" };
  return t.state;
}

/** Subscribe to a session's live events. Returns an unsubscribe function. */
export function subscribe(session: OF1Session, listener: Listener): () => void {
  const t = tracker(session);
  t.listeners.add(listener);
  t.start();
  return () => {
    t.listeners.delete(listener);
    t.touch();
  };
}
