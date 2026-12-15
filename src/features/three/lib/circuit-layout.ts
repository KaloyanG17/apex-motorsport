/**
 * Circuit layout model + pure geometry helpers (client- and server-safe, no three.js import).
 *
 * COORDINATE CONVENTION (shared with the Live agent, see report):
 *  - `points` are a closed-loop centreline in the PROVIDER frame orientation:
 *    x, y = horizontal plane, z = elevation (OpenF1 `location` convention).
 *  - Points are NORMALISED: centred on the horizontal bounding-box centre and scaled so the
 *    larger horizontal extent spans [-1, 1]. Elevation uses the same scale factor.
 *  - `transform` (optional) records the normalisation applied to provider-native units so raw
 *    telemetry positions can be mapped into the same frame: normalised = (raw - c) * scale.
 *  - Fractions are 0..1 of lap distance measured along the centreline from the start/finish line
 *    (points[0]). A range with start > end wraps through the start/finish line.
 */
import { z } from "zod";

export type Vec3Tuple = [number, number, number];

export interface TrackTransform {
  cx: number;
  cy: number;
  cz: number;
  scale: number;
}

export interface CircuitSector {
  index: 1 | 2 | 3;
  startFraction: number;
  endFraction: number;
}

export interface CircuitCorner {
  number: number;
  fraction: number;
  label?: string;
}

export interface DrsZone {
  startFraction: number;
  endFraction: number;
}

export interface CircuitLayout {
  circuitSlug: string;
  name: string;
  points: Vec3Tuple[];
  sectors: CircuitSector[];
  corners: CircuitCorner[];
  drsZones: DrsZone[];
  /** e.g. "openf1-location-derived" */
  source: string;
  authenticity: "OFFICIAL" | "REPRESENTATIVE";
  /** Normalisation applied to provider-native coordinates (optional, recommended). */
  transform?: TrackTransform;
}

const fraction = z.number().min(0).max(1);

export const CircuitLayoutSchema = z.object({
  circuitSlug: z.string().min(1),
  name: z.string(),
  points: z.array(z.tuple([z.number(), z.number(), z.number()])).min(4),
  sectors: z
    .array(z.object({ index: z.union([z.literal(1), z.literal(2), z.literal(3)]), startFraction: fraction, endFraction: fraction }))
    .default([]),
  corners: z.array(z.object({ number: z.number().int(), fraction, label: z.string().optional() })).default([]),
  drsZones: z.array(z.object({ startFraction: fraction, endFraction: fraction })).default([]),
  source: z.string().default("unknown"),
  authenticity: z.enum(["OFFICIAL", "REPRESENTATIVE"]).default("REPRESENTATIVE"),
  transform: z.object({ cx: z.number(), cy: z.number(), cz: z.number(), scale: z.number().positive() }).optional(),
});

/** Validate unknown JSON (e.g. CircuitAsset.layout) into a CircuitLayout, or null. */
export function parseCircuitLayout(input: unknown): CircuitLayout | null {
  const r = CircuitLayoutSchema.safeParse(input);
  return r.success ? (r.data as CircuitLayout) : null;
}

export function wrapFraction(f: number): number {
  if (!Number.isFinite(f)) return 0;
  const w = f % 1;
  return w < 0 ? w + 1 : w;
}

/** Compute the normalisation transform for raw provider points (horizontal bbox centre, max extent → 2). */
export function computeTrackTransform(points: ReadonlyArray<ArrayLike<number>>): TrackTransform {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of points) {
    const x = p[0], y = p[1], z = p[2] ?? 0;
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (Number.isFinite(z)) {
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  if (!Number.isFinite(minX)) return { cx: 0, cy: 0, cz: 0, scale: 1 };
  const extent = Math.max(maxX - minX, maxY - minY);
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    cz: Number.isFinite(minZ) ? (minZ + maxZ) / 2 : 0,
    scale: extent > 0 ? 2 / extent : 1,
  };
}

export function applyTrackTransform(p: ArrayLike<number>, t: TrackTransform): Vec3Tuple {
  return [(p[0] - t.cx) * t.scale, (p[1] - t.cy) * t.scale, ((p[2] ?? 0) - t.cz) * t.scale];
}

/** Normalise raw provider points into the shared layout frame. */
export function normaliseTrackPoints(points: ReadonlyArray<ArrayLike<number>>): { points: Vec3Tuple[]; transform: TrackTransform } {
  const transform = computeTrackTransform(points);
  return { points: points.map((p) => applyTrackTransform(p, transform)), transform };
}

/** Cumulative arc length at each vertex; for closed loops an extra entry holds the full perimeter. */
export function cumulativeLengths(points: ReadonlyArray<Vec3Tuple>, closed = true): number[] {
  const out: number[] = [0];
  const n = points.length;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    out.push(out[i] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return out;
}

/** Point at a lap fraction (arc-length parameterised, linear between vertices). */
export function pointAtFraction(points: ReadonlyArray<Vec3Tuple>, f: number, closed = true, lengths?: number[]): Vec3Tuple {
  const n = points.length;
  if (n === 0) return [0, 0, 0];
  if (n === 1) return [...points[0]] as Vec3Tuple;
  const cum = lengths ?? cumulativeLengths(points, closed);
  const total = cum[cum.length - 1];
  if (total <= 0) return [...points[0]] as Vec3Tuple;
  const target = (closed ? wrapFraction(f) : Math.min(1, Math.max(0, f))) * total;
  // binary search for segment
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= target) lo = mid;
    else hi = mid;
  }
  const segLen = cum[hi] - cum[lo];
  const t = segLen > 0 ? (target - cum[lo]) / segLen : 0;
  const a = points[lo % n];
  const b = points[hi % n];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Lap fraction of the closest point on the (closed) polyline to `p` (horizontal distance). */
export function nearestFraction(points: ReadonlyArray<Vec3Tuple>, p: ArrayLike<number>, lengths?: number[]): number {
  const n = points.length;
  if (n < 2) return 0;
  const cum = lengths ?? cumulativeLengths(points, true);
  const total = cum[cum.length - 1];
  let best = Infinity;
  let bestAt = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
    t = Math.min(1, Math.max(0, t));
    const qx = a[0] + dx * t, qy = a[1] + dy * t;
    const d = (p[0] - qx) ** 2 + (p[1] - qy) ** 2;
    if (d < best) {
      best = d;
      bestAt = cum[i] + (cum[i + 1] - cum[i]) * t;
    }
  }
  return total > 0 ? wrapFraction(bestAt / total) : 0;
}

/** Is fraction f inside [start, end] (handles wrap through start/finish)? */
export function fractionInRange(f: number, start: number, end: number): boolean {
  const x = wrapFraction(f);
  return start <= end ? x >= start && x <= end : x >= start || x <= end;
}

/** Sector index (1..3) for a fraction, or null if sectors aren't defined. */
export function sectorAt(layout: Pick<CircuitLayout, "sectors">, f: number): 1 | 2 | 3 | null {
  for (const s of layout.sectors) if (fractionInRange(f, s.startFraction, s.endFraction)) return s.index;
  return null;
}

/** Length of a (possibly wrapping) fraction range. */
export function rangeLength(start: number, end: number): number {
  return start <= end ? end - start : 1 - start + end;
}
