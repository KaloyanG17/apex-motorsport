/**
 * Pure geometry: derive a circuit centreline + sectors/corners/DRS zones from ONE lap of OpenF1
 * `location` samples (+ that lap's `car_data` and sector times). Deterministic, unit-tested.
 *
 * Method
 *  1. order samples by time, drop (0,0,0) placeholders and duplicate positions
 *  2. resample to N points evenly spaced by arc length on the CLOSED loop (lap start = fraction 0)
 *  3. circular moving-average smoothing (removes ~1 m GPS-ish jitter)
 *  4. normalise to a unit frame (centre bbox, longest horizontal extent → [-1, 1]; z same scale)
 *  5. sectors: sector END times (from the lap's sector durations) → arc-length fraction via the
 *     sample time→distance mapping
 *  6. corners: peaks of |curvature| (heading change per unit length) above a threshold, ≥ minGap apart —
 *     APPROXIMATE, numbered in lap order from the timing line, may not match official numbering
 *  7. DRS zones: contiguous runs where car_data `drs >= 10` (open), ≥ 3 samples; none when drs is null (2026+)
 */
import type { CircuitLayout } from "./types";

export interface TimedPoint {
  ts: number; // epoch ms
  x: number;
  y: number;
  z: number;
}
export interface TimedDrs {
  ts: number;
  drs: number | null;
}

export interface GeometryInput {
  points: TimedPoint[];
  drs: TimedDrs[];
  lapStartTs: number;
  lapDurationMs: number;
  /** sector durations in ms (null if unknown) */
  sectorMs: [number | null, number | null, number | null];
  resolution?: number;
}

export type Geometry = Pick<CircuitLayout, "points" | "sectors" | "corners" | "drsZones"> & { transform: NonNullable<CircuitLayout["transform"]> };

const round = (v: number, d = 4) => Math.round(v * 10 ** d) / 10 ** d;

function cleanPoints(points: TimedPoint[]): TimedPoint[] {
  const sorted = [...points].filter((p) => !(p.x === 0 && p.y === 0 && p.z === 0)).sort((a, b) => a.ts - b.ts);
  const out: TimedPoint[] = [];
  for (const p of sorted) {
    const prev = out.at(-1);
    if (prev && prev.x === p.x && prev.y === p.y) continue;
    out.push(p);
  }
  return out;
}

/** cumulative 2D arc length (ground plane) */
function cumulative(points: { x: number; y: number }[]): number[] {
  const d = [0];
  for (let i = 1; i < points.length; i++) d.push(d[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  return d;
}

function interpAt<T extends Record<K, number>, K extends string>(arr: number[], vals: T[], key: K, target: number): number {
  if (target <= arr[0]) return vals[0][key];
  if (target >= arr[arr.length - 1]) return vals[vals.length - 1][key];
  let lo = 0;
  let hi = arr.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= target) lo = mid;
    else hi = mid;
  }
  const span = arr[hi] - arr[lo] || 1;
  const f = (target - arr[lo]) / span;
  return vals[lo][key] + (vals[hi][key] - vals[lo][key]) * f;
}

/** time (epoch ms) → lap-distance fraction [0,1] using the sample timeline. */
export function makeTimeToFraction(points: TimedPoint[]) {
  const cum = cumulative(points);
  const closing = Math.hypot(points[0].x - points[points.length - 1].x, points[0].y - points[points.length - 1].y);
  const total = cum[cum.length - 1] + closing;
  const ts = points.map((p) => p.ts);
  const rows = cum.map((c) => ({ c }));
  return (time: number) => {
    const c = interpAt(ts, rows, "c", time);
    return Math.min(1, Math.max(0, c / total));
  };
}

function smoothCircular(pts: [number, number, number][], window: number): [number, number, number][] {
  const n = pts.length;
  const h = Math.floor(window / 2);
  return pts.map((_, i) => {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let k = -h; k <= h; k++) {
      const p = pts[(i + k + n) % n];
      sx += p[0];
      sy += p[1];
      sz += p[2];
    }
    const c = 2 * h + 1;
    return [sx / c, sy / c, sz / c];
  });
}

export function resampleClosed(points: TimedPoint[], n: number): [number, number, number][] {
  const loop = [...points, points[0]];
  const cum = cumulative(loop);
  const total = cum[cum.length - 1];
  const out: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const target = (i / n) * total;
    out.push([interpAt(cum, loop, "x", target), interpAt(cum, loop, "y", target), interpAt(cum, loop, "z", target)]);
  }
  return out;
}

export function unitTransform(pts: [number, number, number][]): { cx: number; cy: number; cz: number; scale: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sumZ = 0;
  for (const [x, y, z] of pts) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    sumZ += z;
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = sumZ / pts.length;
  const half = Math.max(maxX - minX, maxY - minY) / 2 || 1;
  return { cx, cy, cz, scale: 1 / half };
}

export function applyTransform(pts: [number, number, number][], t: { cx: number; cy: number; cz: number; scale: number }): [number, number, number][] {
  return pts.map(([x, y, z]) => [round((x - t.cx) * t.scale), round((y - t.cy) * t.scale), round((z - t.cz) * t.scale)]);
}

export function normaliseUnit(pts: [number, number, number][]): [number, number, number][] {
  return applyTransform(pts, unitTransform(pts));
}

/** Signed heading change per point on a closed polyline (radians), using a ±k neighbourhood. */
export function curvature(pts: [number, number, number][], k = 3): number[] {
  const n = pts.length;
  return pts.map((_, i) => {
    const a = pts[(i - k + n) % n];
    const b = pts[i];
    const c = pts[(i + k) % n];
    const h1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const h2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    let d = h2 - h1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  });
}

export function detectCorners(pts: [number, number, number][], opts: { threshold?: number; minGapFraction?: number } = {}) {
  const n = pts.length;
  const threshold = opts.threshold ?? 0.22; // rad over ±3 points (≈ 2% of lap)
  const minGap = Math.max(2, Math.round((opts.minGapFraction ?? 0.018) * n));
  const curv = curvature(pts).map(Math.abs);
  const peaks: number[] = [];
  for (let i = 0; i < n; i++) {
    const v = curv[i];
    if (v < threshold) continue;
    let isMax = true;
    for (let k = -minGap; k <= minGap; k++) {
      if (k !== 0 && curv[(i + k + n) % n] > v) {
        isMax = false;
        break;
      }
    }
    if (isMax && !peaks.some((p) => Math.min(Math.abs(p - i), n - Math.abs(p - i)) < minGap)) peaks.push(i);
  }
  return peaks.sort((a, b) => a - b).map((i, idx) => ({ number: idx + 1, fraction: round(i / n), label: `T${idx + 1}` }));
}

export function detectDrsZones(drs: TimedDrs[], toFraction: (ts: number) => number, minSamples = 3) {
  const sorted = [...drs].sort((a, b) => a.ts - b.ts);
  const zones: { startFraction: number; endFraction: number }[] = [];
  let runStart = -1;
  let gap = 0;
  let lastOpen = -1;
  const flush = () => {
    if (runStart >= 0 && lastOpen - runStart + 1 >= minSamples) {
      zones.push({ startFraction: round(toFraction(sorted[runStart].ts)), endFraction: round(toFraction(sorted[lastOpen].ts)) });
    }
    runStart = -1;
    gap = 0;
  };
  sorted.forEach((s, i) => {
    const open = s.drs != null && s.drs >= 10;
    if (open) {
      if (runStart < 0) runStart = i;
      lastOpen = i;
      gap = 0;
    } else if (runStart >= 0) {
      gap++;
      if (gap > 1) flush(); // tolerate a single dropped sample inside a zone
    }
  });
  flush();
  return zones.filter((z) => z.endFraction > z.startFraction);
}

export function buildGeometry(input: GeometryInput): Geometry | null {
  const pts = cleanPoints(input.points);
  if (pts.length < 50) return null;
  const n = input.resolution ?? 400;
  const resampled = resampleClosed(pts, n);
  const smoothed = smoothCircular(resampled, 5);
  const transform = unitTransform(smoothed);
  const points = applyTransform(smoothed, transform);
  const toFraction = makeTimeToFraction(pts);

  const [s1, s2, s3] = input.sectorMs;
  let sectors: CircuitLayout["sectors"] = [];
  if (s1 != null && s2 != null && s3 != null) {
    const f1 = round(toFraction(input.lapStartTs + s1));
    const f2 = round(toFraction(input.lapStartTs + s1 + s2));
    if (f1 > 0 && f2 > f1 && f2 < 1) {
      sectors = [
        { index: 1, startFraction: 0, endFraction: f1 },
        { index: 2, startFraction: f1, endFraction: f2 },
        { index: 3, startFraction: f2, endFraction: 1 },
      ];
    }
  }

  return {
    points,
    sectors,
    corners: detectCorners(points),
    drsZones: detectDrsZones(input.drs, toFraction),
    transform: { cx: round(transform.cx, 3), cy: round(transform.cy, 3), cz: round(transform.cz, 3), scale: transform.scale },
  };
}
