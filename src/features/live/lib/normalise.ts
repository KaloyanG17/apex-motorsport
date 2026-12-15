/**
 * Pure normalisation: raw OpenF1 arrays → contract `LiveSessionState` (+ UI insights).
 * No I/O, no clock reads — `now` is injected so mode logic is testable.
 */
import type { LiveSessionState, LiveTimingRow, RaceControlMessage, WeatherSnapshot } from "@/contracts/live";
import type {
  OF1CarData,
  OF1Driver,
  OF1Interval,
  OF1Lap,
  OF1Location,
  OF1Meeting,
  OF1Pit,
  OF1Position,
  OF1RaceControl,
  OF1Session,
  OF1SessionResult,
  OF1Stint,
  OF1Weather,
} from "../providers/openf1-schemas";
import type { LiveMode, LiveSessionInsights, LiveSessionView } from "./types";

export const LIVE_FRESHNESS_MS = 60_000;
/** Sessions overrun their scheduled end (red flags, delays); OpenF1 itself treats data as live until +30 min. */
export const LIVE_END_GRACE_MS = 30 * 60_000;
const STALE_INTERVAL_MS = 120_000;

export interface SessionBundle {
  session: OF1Session;
  meeting: OF1Meeting | null;
  drivers: OF1Driver[];
  positions: OF1Position[];
  intervals: OF1Interval[];
  laps: OF1Lap[];
  stints: OF1Stint[];
  pits: OF1Pit[];
  raceControl: OF1RaceControl[];
  weather: OF1Weather[];
  results: OF1SessionResult[];
}

export interface BuildOptions {
  now: Date;
  fetchedAt: Date;
  /** driver_number → internal driver slug (resolved via DB); missing → null */
  slugByNumber?: Map<number, string>;
  raceControlLimit?: number;
}

const t = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);
const toMs = (s: number | null | undefined) => (s == null || !Number.isFinite(s) ? null : Math.round(s * 1000));

/**
 * LIVE only if `now` is inside the session window (start … end + grace) AND the newest data point is < 60s old.
 * HISTORICAL if any data exists. Otherwise UNAVAILABLE.
 */
export function determineMode(args: {
  now: Date;
  dateStart: string;
  dateEnd: string;
  newestDataAt: string | null;
  hasData: boolean;
}): LiveMode {
  const now = args.now.getTime();
  const start = t(args.dateStart);
  const end = t(args.dateEnd);
  const newest = t(args.newestDataAt);
  const inWindow = Number.isFinite(start) && Number.isFinite(end) && now >= start && now <= end + LIVE_END_GRACE_MS;
  const fresh = Number.isFinite(newest) && now - newest >= -5_000 && now - newest < LIVE_FRESHNESS_MS;
  if (args.hasData && inWindow && fresh) return "LIVE";
  if (args.hasData) return "HISTORICAL";
  return "UNAVAILABLE";
}

/** Latest record per driver by `date`. */
export function latestByDriver<T extends { driver_number: number; date: string }>(rows: T[]): Map<number, T> {
  const out = new Map<number, T>();
  for (const r of rows) {
    const prev = out.get(r.driver_number);
    if (!prev || r.date >= prev.date) out.set(r.driver_number, r);
  }
  return out;
}

/** OpenF1 gap value → display string. Numbers become "+1.234"; strings ("+1 LAP") pass through. */
export function formatGap(v: number | string | null): string | null {
  if (v == null) return null;
  if (typeof v === "string") return v.trim() || null;
  if (!Number.isFinite(v)) return null;
  return `+${v.toFixed(3)}`;
}

export function newestDataPoint(b: Pick<SessionBundle, "positions" | "intervals" | "laps" | "raceControl" | "weather" | "pits">): string | null {
  let best: string | null = null;
  let bestT = -Infinity;
  const consider = (iso: string | null | undefined) => {
    const v = t(iso);
    if (Number.isFinite(v) && v > bestT) {
      bestT = v;
      best = iso ?? null;
    }
  };
  for (const r of b.positions) consider(r.date);
  for (const r of b.intervals) consider(r.date);
  for (const r of b.raceControl) consider(r.date);
  for (const r of b.weather) consider(r.date);
  for (const r of b.pits) consider(r.date);
  for (const r of b.laps) consider(r.date_start);
  return best ? new Date(bestT).toISOString() : null;
}

const RACE_TYPES = new Set(["Race"]);
export const isRaceLike = (s: Pick<OF1Session, "session_type" | "session_name">) =>
  RACE_TYPES.has(s.session_type) || /sprint$/i.test(s.session_name) || s.session_name === "Sprint";

function pretty(s: string) {
  return s
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

/** Session status from race control "SessionStatus" messages, falling back to the clock window. */
export function deriveStatus(rc: OF1RaceControl[], session: OF1Session, now: Date, hasData: boolean): string | null {
  const statusMsgs = rc.filter((m) => m.category === "SessionStatus").sort((a, b) => a.date.localeCompare(b.date));
  const last = statusMsgs.at(-1);
  if (last) {
    const m = last.message.replace(/^SESSION\s+/i, "");
    return pretty(m);
  }
  if (session.is_cancelled) return "Cancelled";
  const nowT = now.getTime();
  if (nowT < t(session.date_start)) return "Scheduled";
  if (nowT > t(session.date_end) + LIVE_END_GRACE_MS) return hasData ? "Finished" : null;
  return null;
}

/** Latest track-wide state: RED/YELLOW/GREEN flags with scope Track, or safety-car deployments. */
export function deriveTrackStatus(rc: OF1RaceControl[]): string | null {
  const sorted = [...rc].sort((a, b) => a.date.localeCompare(b.date));
  let status: string | null = null;
  for (const m of sorted) {
    if (m.category === "SafetyCar") {
      const msg = m.message.toUpperCase();
      if (msg.includes("VIRTUAL SAFETY CAR DEPLOYED") || msg.includes("VSC DEPLOYED")) status = "VIRTUAL SAFETY CAR";
      else if (msg.includes("SAFETY CAR DEPLOYED")) status = "SAFETY CAR";
      else if (msg.includes("ENDING") || msg.includes("IN THIS LAP")) status = status === "RED" ? status : "GREEN";
    } else if (m.category === "Flag" && m.flag && (m.scope === "Track" || m.flag === "RED" || m.flag === "CHEQUERED")) {
      if (["GREEN", "CLEAR"].includes(m.flag)) {
        if (m.scope === "Track") status = "GREEN";
      } else status = m.flag;
    }
  }
  return status;
}

export function normaliseRaceControl(rc: OF1RaceControl[], limit = 80): RaceControlMessage[] {
  return [...rc]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map((m) => ({ at: new Date(m.date).toISOString(), category: m.category, flag: m.flag, message: m.message, lap: m.lap_number }));
}

export function normaliseWeather(rows: OF1Weather[]): WeatherSnapshot | null {
  const latest = [...rows].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  if (!latest) return null;
  return {
    at: new Date(latest.date).toISOString(),
    airTempC: latest.air_temperature,
    trackTempC: latest.track_temperature,
    humidity: latest.humidity,
    rainfall: latest.rainfall,
    windSpeedMs: latest.wind_speed,
  };
}

const minNullable = (a: number | null, b: number | null) => (a == null ? b : b == null ? a : Math.min(a, b));

export function buildSessionState(bundle: SessionBundle, opts: BuildOptions): LiveSessionView {
  const { session, meeting } = bundle;
  const slugs = opts.slugByNumber ?? new Map<number, string>();
  const raceLike = isRaceLike(session);
  const newestDataAt = newestDataPoint(bundle);
  const hasData = bundle.positions.length > 0 || bundle.laps.length > 0 || bundle.intervals.length > 0;
  const mode = determineMode({ now: opts.now, dateStart: session.date_start, dateEnd: session.date_end, newestDataAt, hasData });

  const driverInfo = new Map(bundle.drivers.map((d) => [d.driver_number, d]));
  const latestPos = latestByDriver(bundle.positions);
  const latestInt = latestByDriver(bundle.intervals);
  // A driver's last interval far older than the newest one (retired / stopped) is stale — drop it.
  const newestInterval = Math.max(-Infinity, ...[...latestInt.values()].map((r) => t(r.date)));
  for (const [n, r] of latestInt) if (newestInterval - t(r.date) > STALE_INTERVAL_MS) latestInt.delete(n);

  const lapsByDriver = new Map<number, OF1Lap[]>();
  for (const l of bundle.laps) {
    const arr = lapsByDriver.get(l.driver_number) ?? [];
    arr.push(l);
    lapsByDriver.set(l.driver_number, arr);
  }
  for (const arr of lapsByDriver.values()) arr.sort((a, b) => a.lap_number - b.lap_number);

  const stintsByDriver = new Map<number, OF1Stint[]>();
  for (const s of bundle.stints) {
    const arr = stintsByDriver.get(s.driver_number) ?? [];
    arr.push(s);
    stintsByDriver.set(s.driver_number, arr);
  }
  const pitCount = new Map<number, number>();
  for (const p of bundle.pits) pitCount.set(p.driver_number, (pitCount.get(p.driver_number) ?? 0) + 1);

  const numbers = new Set<number>([
    ...driverInfo.keys(),
    ...latestPos.keys(),
    ...lapsByDriver.keys(),
  ]);

  const personalBest: Record<number, [number | null, number | null, number | null]> = {};
  const overallBestSectors: [number | null, number | null, number | null] = [null, null, null];
  let overallBestLap: number | null = null;

  const rows: LiveTimingRow[] = [];
  for (const n of numbers) {
    const info = driverInfo.get(n);
    const laps = lapsByDriver.get(n) ?? [];
    const latestLap = laps.at(-1) ?? null;
    const lastCompleted = [...laps].reverse().find((l) => l.lap_duration != null) ?? null;
    let best: number | null = null;
    const pb: [number | null, number | null, number | null] = [null, null, null];
    let st: number | null = null;
    for (const l of laps) {
      best = minNullable(best, toMs(l.lap_duration));
      pb[0] = minNullable(pb[0], toMs(l.duration_sector_1));
      pb[1] = minNullable(pb[1], toMs(l.duration_sector_2));
      pb[2] = minNullable(pb[2], toMs(l.duration_sector_3));
      if (l.st_speed != null) st = st == null ? l.st_speed : Math.max(st, l.st_speed);
    }
    personalBest[n] = pb;
    for (let i = 0; i < 3; i++) overallBestSectors[i] = minNullable(overallBestSectors[i], pb[i]);
    overallBestLap = minNullable(overallBestLap, best);

    const stints = (stintsByDriver.get(n) ?? []).sort((a, b) => a.stint_number - b.stint_number);
    const stint = stints.at(-1) ?? null;
    let tyre: LiveTimingRow["tyre"] = null;
    if (stint) {
      const currentLap = latestLap?.lap_number ?? stint.lap_end ?? stint.lap_start ?? null;
      const endLap = stint.lap_end != null && currentLap != null ? Math.min(stint.lap_end, currentLap) : currentLap;
      const age =
        stint.tyre_age_at_start != null && stint.lap_start != null && endLap != null
          ? stint.tyre_age_at_start + Math.max(0, endLap - stint.lap_start)
          : stint.tyre_age_at_start;
      tyre = { compound: stint.compound, ageLaps: age };
    }

    const position = latestPos.get(n)?.position ?? null;
    const iv = position === 1 ? undefined : latestInt.get(n);
    rows.push({
      position,
      driverNumber: n,
      driverSlug: slugs.get(n) ?? null,
      code: info?.name_acronym ?? null,
      teamColor: info?.team_colour ? `#${info.team_colour.replace(/^#/, "")}` : null,
      lastLapMs: toMs(lastCompleted?.lap_duration),
      bestLapMs: best,
      sectorsMs: [toMs(latestLap?.duration_sector_1), toMs(latestLap?.duration_sector_2), toMs(latestLap?.duration_sector_3)],
      gapToLeader: raceLike ? formatGap(iv?.gap_to_leader ?? null) : null,
      interval: raceLike ? formatGap(iv?.interval ?? null) : null,
      tyre,
      pitStops: pitCount.get(n) ?? 0,
      speedTrapKph: st,
    });
  }

  rows.sort((a, b) => (a.position ?? 999) - (b.position ?? 999) || a.driverNumber - b.driverNumber);

  // Practice / qualifying: no intervals feed — derive gaps from best laps (provider data, not invented).
  if (!raceLike) {
    const byBest = [...rows].filter((r) => r.bestLapMs != null).sort((a, b) => a.bestLapMs! - b.bestLapMs!);
    byBest.forEach((r, i) => {
      if (i === 0) return;
      r.gapToLeader = `+${((r.bestLapMs! - byBest[0].bestLapMs!) / 1000).toFixed(3)}`;
      r.interval = `+${((r.bestLapMs! - byBest[i - 1].bestLapMs!) / 1000).toFixed(3)}`;
    });
  }

  const leader = rows.find((r) => r.position === 1);
  const leaderLaps = leader ? lapsByDriver.get(leader.driverNumber) : undefined;
  const maxLap = Math.max(0, ...bundle.laps.map((l) => l.lap_number));
  const lap = leaderLaps?.at(-1)?.lap_number ?? (maxLap || null);
  const finished = bundle.raceControl.some((m) => m.flag === "CHEQUERED" || /SESSION FINISHED|SESSION ENDED/i.test(m.message));
  // OpenF1 has no scheduled lap count: only known once the race is over (classified distance).
  const resultLaps = Math.max(0, ...bundle.results.map((r) => r.number_of_laps ?? 0));
  const totalLaps = raceLike && finished ? resultLaps || lap || null : null;

  const insights: LiveSessionInsights = {
    sessionType: session.session_type,
    isRaceLike: raceLike,
    year: session.year,
    meetingKey: session.meeting_key,
    circuitKey: session.circuit_key,
    circuitShortName: session.circuit_short_name,
    countryName: session.country_name,
    dateStart: session.date_start,
    dateEnd: session.date_end,
    newestDataAt,
    fetchedAt: opts.fetchedAt.toISOString(),
    overallBestLapMs: overallBestLap,
    overallBestSectorsMs: overallBestSectors,
    personalBestSectorsMs: personalBest,
    trackStatus: deriveTrackStatus(bundle.raceControl),
    drivers: Object.fromEntries(
      bundle.drivers.map((d) => [d.driver_number, { fullName: d.full_name, teamName: d.team_name, headshotUrl: d.headshot_url }]),
    ),
  };

  return {
    sessionKey: String(session.session_key),
    meetingName: meeting?.meeting_name ?? `${session.location} ${session.year}`,
    sessionName: session.session_name,
    mode,
    status: deriveStatus(bundle.raceControl, session, opts.now, hasData),
    lap: raceLike ? lap : null,
    totalLaps,
    timing: rows,
    raceControl: normaliseRaceControl(bundle.raceControl, opts.raceControlLimit),
    weather: normaliseWeather(bundle.weather),
    provenance: { source: "openf1", updatedAt: newestDataAt ?? opts.fetchedAt.toISOString(), isFixture: false },
    insights,
  };
}

/** State for a session we know about but which has no data (yet). Never fabricates rows. */
export function emptySessionState(session: OF1Session, meeting: OF1Meeting | null, now: Date): LiveSessionView {
  return buildSessionState(
    { session, meeting, drivers: [], positions: [], intervals: [], laps: [], stints: [], pits: [], raceControl: [], weather: [], results: [] },
    { now, fetchedAt: now },
  );
}

// ───────────── Incremental merge (live hub) ─────────────

/** Merge laps by (driver, lap) — later records win (lap rows fill in as sectors complete). */
export function mergeLaps(prev: OF1Lap[], next: OF1Lap[]): OF1Lap[] {
  const m = new Map(prev.map((l) => [`${l.driver_number}:${l.lap_number}`, l]));
  for (const l of next) m.set(`${l.driver_number}:${l.lap_number}`, l);
  return [...m.values()];
}

/** Append dated rows, dropping exact duplicates (same driver + date + message/position). */
export function mergeDated<T extends { date: string }>(prev: T[], next: T[], key: (r: T) => string): T[] {
  const seen = new Set(prev.map(key));
  const out = [...prev];
  for (const r of next) {
    const k = key(r);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(r);
    }
  }
  return out;
}

// ───────────── Telemetry merge ─────────────

export interface MergedSample {
  t: number;
  x: number;
  y: number;
  z: number;
  speedKph: number | null;
  throttle: number | null;
  brake: number | null;
  gear: number | null;
  rpm: number | null;
  drs: number | null;
}

/**
 * Merge location (x,y,z ~3.7 Hz) with car_data (~3.7 Hz, different clock ticks) by timestamp.
 * Timeline = location samples; each gets the nearest car_data sample within `maxSkewMs`.
 * `t` = ms since `lapStartIso`.
 */
export function mergeTelemetry(location: OF1Location[], car: OF1CarData[], lapStartIso: string, maxSkewMs = 400): MergedSample[] {
  const start = t(lapStartIso);
  const loc = [...location].sort((a, b) => a.date.localeCompare(b.date));
  const cars = [...car].sort((a, b) => a.date.localeCompare(b.date)).map((c) => ({ c, ts: t(c.date) }));
  const out: MergedSample[] = [];
  let j = 0;
  for (const l of loc) {
    const ts = t(l.date);
    while (j + 1 < cars.length && Math.abs(cars[j + 1].ts - ts) <= Math.abs(cars[j].ts - ts)) j++;
    const near = cars[j] && Math.abs(cars[j].ts - ts) <= maxSkewMs ? cars[j].c : null;
    out.push({
      t: Math.max(0, Math.round(ts - start)),
      x: l.x,
      y: l.y,
      z: l.z,
      speedKph: near?.speed ?? null,
      throttle: near?.throttle ?? null,
      brake: near?.brake ?? null,
      gear: near?.n_gear ?? null,
      rpm: near?.rpm ?? null,
      drs: near?.drs ?? null,
    });
  }
  // Drop (0,0,0) placeholders OpenF1 emits when position is unknown.
  return out.filter((s) => !(s.x === 0 && s.y === 0 && s.z === 0));
}

/** Fastest lap with a duration; prefers non-pit-out laps. */
export function pickFastestLap(laps: OF1Lap[]): OF1Lap | null {
  const timed = laps.filter((l) => l.lap_duration != null && l.date_start);
  const clean = timed.filter((l) => !l.is_pit_out_lap);
  const pool = clean.length ? clean : timed;
  return pool.sort((a, b) => a.lap_duration! - b.lap_duration!)[0] ?? null;
}
