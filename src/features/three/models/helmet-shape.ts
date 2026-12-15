/**
 * Representative closed-face racing helmet shape (pure math, no three.js import so it is testable).
 * Helmet front = +Z, up = +Y. Directions use θ (azimuth, 0 = front, +π/2 = +X side) and φ (polar, 0 = top).
 */

export type P3 = { x: number; y: number; z: number };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (e0: number, e1: number, v: number) => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

export function dirFromAngles(theta: number, phi: number): P3 {
  const s = Math.sin(phi);
  return { x: s * Math.sin(theta), y: Math.cos(phi), z: s * Math.cos(theta) };
}

/** Lower edge of the shell: higher at the chin, lower at the nape. */
export function phiMax(theta: number): number {
  return 2.2 + 0.28 * ((1 - Math.cos(theta)) / 2);
}

/** Deform a unit direction into the helmet shell (with an outward `offset` in shell units). */
export function shellPoint(theta: number, phi: number, offset = 0): P3 {
  const d = dirFromAngles(theta, phi);
  let x = d.x * 0.84;
  let y = d.y * 0.95;
  let z = d.z * 1.06;
  const low = smooth(0, -0.9, d.y);
  const front = smooth(-0.1, 0.8, d.z);
  // chin bar pushes forward/down, cheeks taper inward, nape tucks in slightly
  z += 0.17 * front * low;
  x *= 1 - 0.12 * low;
  y -= 0.08 * low * (1 - front * 0.5);
  const back = smooth(0.2, -0.9, d.z);
  z += 0.04 * back * low; // tuck nape (z is negative there → less negative)
  // slight crown peak toward the rear for the aero profile
  y += 0.03 * smooth(0.5, 1, d.y) * smooth(0.3, -0.6, d.z);
  const k = 1 + offset;
  return { x: x * k, y: y * k, z: z * k };
}

/** Approximate outward normal by finite differences. */
export function shellNormal(theta: number, phi: number): P3 {
  const e = 1e-3;
  const a = shellPoint(theta + e, phi);
  const b = shellPoint(theta - e, phi);
  const c = shellPoint(theta, phi + e);
  const d = shellPoint(theta, phi - e);
  const tu = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
  const tv = { x: c.x - d.x, y: c.y - d.y, z: c.z - d.z };
  // cross(tv, tu) points outward for this parameterisation
  let n = { x: tv.y * tu.z - tv.z * tu.y, y: tv.z * tu.x - tv.x * tu.z, z: tv.x * tu.y - tv.y * tu.x };
  const len = Math.hypot(n.x, n.y, n.z) || 1;
  n = { x: n.x / len, y: n.y / len, z: n.z / len };
  // guarantee outward (dot with position > 0)
  const p = shellPoint(theta, phi);
  if (n.x * p.x + n.y * p.y + n.z * p.z < 0) n = { x: -n.x, y: -n.y, z: -n.z };
  return n;
}

/** UV ↔ angles used by the shell geometry AND the livery texture (u = 0.5 is the front). */
export function shellAngles(u: number, v: number): { theta: number; phi: number } {
  const theta = (u - 0.5) * Math.PI * 2;
  return { theta, phi: v * phiMax(theta) };
}

export const EYEPORT = { theta: [-1.0, 1.0] as const, phi: [1.2, 1.72] as const };
export const VISOR = { theta: [-1.2, 1.2] as const, phi: [1.08, 1.82] as const };
