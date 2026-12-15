/**
 * Pure telemetry helpers: preparation (sorting/filtering/distance), interpolation and chart series.
 * No fabricated values: missing channels stay null.
 */
import type { TelemetryLap, TelemetrySample } from "@/contracts/live";

export interface PreparedTelemetry {
  samples: TelemetrySample[];
  /** cumulative distance (metres if derived from speed, provider units otherwise) at each sample */
  distance: number[];
  durationMs: number;
  totalDistance: number;
  distanceSource: "speed" | "position";
  /** true if samples carry non-degenerate x/y positions */
  hasPositions: boolean;
}

export interface InterpolatedSample {
  t: number;
  x: number;
  y: number;
  z: number;
  speedKph: number | null;
  throttle: number | null;
  brake: number | null;
  gear: number | null;
  rpm: number | null;
  distance: number;
  /** 0..1 of lap distance */
  progress: number;
  index: number;
}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function prepareTelemetry(input: TelemetryLap | TelemetrySample[]): PreparedTelemetry {
  const raw = Array.isArray(input) ? input : input.samples;
  const samples = raw
    .filter((s) => s && finite(s.t))
    .slice()
    .sort((a, b) => a.t - b.t)
    // drop duplicate timestamps (keep first)
    .filter((s, i, arr) => i === 0 || s.t !== arr[i - 1].t);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of samples) {
    if (finite(s.x) && finite(s.y)) {
      minX = Math.min(minX, s.x);
      maxX = Math.max(maxX, s.x);
      minY = Math.min(minY, s.y);
      maxY = Math.max(maxY, s.y);
    }
  }
  const hasPositions = samples.length > 1 && Number.isFinite(minX) && maxX - minX + (maxY - minY) > 0;

  const withSpeed = samples.filter((s) => finite(s.speedKph)).length;
  const useSpeed = samples.length > 1 && withSpeed / samples.length >= 0.8;
  const distance: number[] = new Array(samples.length).fill(0);
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    let d = 0;
    if (useSpeed) {
      const va = finite(a.speedKph) ? a.speedKph : finite(b.speedKph) ? b.speedKph : 0;
      const vb = finite(b.speedKph) ? b.speedKph : va;
      d = (((va + vb) / 2) / 3.6) * ((b.t - a.t) / 1000);
    } else if (hasPositions) {
      d = Math.hypot(b.x - a.x, b.y - a.y, (b.z ?? 0) - (a.z ?? 0));
    } else {
      d = b.t - a.t; // fall back to time as the axis
    }
    distance[i] = distance[i - 1] + Math.max(0, d);
  }
  const durationMs = samples.length > 1 ? samples[samples.length - 1].t - samples[0].t : 0;
  return {
    samples,
    distance,
    durationMs,
    totalDistance: distance[distance.length - 1] ?? 0,
    distanceSource: useSpeed ? "speed" : "position",
    hasPositions,
  };
}

/** Index i such that times[i] <= t < times[i+1] (clamped). */
export function findSegment(samples: ReadonlyArray<{ t: number }>, t: number): number {
  const n = samples.length;
  if (n < 2 || t <= samples[0].t) return 0;
  if (t >= samples[n - 1].t) return n - 2;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= t) lo = mid;
    else hi = mid;
  }
  return lo;
}

function lerpNullable(a: number | null, b: number | null, k: number): number | null {
  if (finite(a) && finite(b)) return a + (b - a) * k;
  if (finite(a)) return a;
  if (finite(b)) return b;
  return null;
}

/**
 * Interpolated state at `tMs` measured from the first sample (0 = lap start).
 * Continuous channels are linearly interpolated; gear is stepped (previous sample).
 */
export function interpolateSample(prep: PreparedTelemetry, tMs: number): InterpolatedSample | null {
  const { samples, distance } = prep;
  if (samples.length === 0) return null;
  const t0 = samples[0].t;
  const t = t0 + Math.min(Math.max(0, tMs), prep.durationMs);
  if (samples.length === 1) {
    const s = samples[0];
    return { ...s, t: 0, distance: 0, progress: 0, index: 0 };
  }
  const i = findSegment(samples, t);
  const a = samples[i];
  const b = samples[i + 1];
  const span = b.t - a.t;
  const k = span > 0 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 0;
  const d = distance[i] + (distance[i + 1] - distance[i]) * k;
  return {
    t: t - t0,
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    z: (a.z ?? 0) + ((b.z ?? 0) - (a.z ?? 0)) * k,
    speedKph: lerpNullable(a.speedKph, b.speedKph, k),
    throttle: lerpNullable(a.throttle, b.throttle, k),
    brake: lerpNullable(a.brake, b.brake, k),
    gear: k < 1 ? a.gear : b.gear,
    rpm: lerpNullable(a.rpm, b.rpm, k),
    distance: d,
    progress: prep.totalDistance > 0 ? d / prep.totalDistance : 0,
    index: i,
  };
}

/** Time (ms from lap start) at which the given distance is reached. */
export function timeAtDistance(prep: PreparedTelemetry, d: number): number {
  const { samples, distance } = prep;
  if (samples.length < 2) return 0;
  const target = Math.min(Math.max(0, d), prep.totalDistance);
  let lo = 0, hi = distance.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (distance[mid] <= target) lo = mid;
    else hi = mid;
  }
  const span = distance[hi] - distance[lo];
  const k = span > 0 ? (target - distance[lo]) / span : 0;
  return samples[lo].t + (samples[hi].t - samples[lo].t) * k - samples[0].t;
}

export type SeriesKey = "speedKph" | "throttle" | "brake" | "rpm" | "gear";

/** [distance, value] pairs for a channel, evenly thinned to at most maxPoints. Null values are skipped. */
export function seriesFor(prep: PreparedTelemetry, key: SeriesKey, maxPoints = 400): [number, number][] {
  const n = prep.samples.length;
  const step = Math.max(1, Math.ceil(n / maxPoints));
  const out: [number, number][] = [];
  for (let i = 0; i < n; i += step) {
    const v = prep.samples[i][key];
    if (finite(v)) out.push([prep.distance[i], v]);
  }
  const last = n - 1;
  if (n > 0 && last % step !== 0) {
    const v = prep.samples[last][key];
    if (finite(v)) out.push([prep.distance[last], v]);
  }
  return out;
}

export function channelAvailable(prep: PreparedTelemetry, key: SeriesKey): boolean {
  return prep.samples.some((s) => finite(s[key]));
}
