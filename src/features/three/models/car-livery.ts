"use client";

/**
 * Livery textures for lofted car bodies (UV: u = angle around the body, 0 = +x side, 0.25 = top;
 * v = along the length, 0 = rear, 1 = front). Generic two-tone design in team colours.
 */
import * as THREE from "three";
import { inkOn, type CarSpec } from "../lib/livery";

const smooth = (e0: number, e1: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** u-interval(s) where sin(2πu) < b (lower part of the body). */
function belowSpan(b: number): [number, number] {
  const c = Math.min(1, Math.max(-1, b));
  const a = Math.asin(c);
  return [(Math.PI - a) / (2 * Math.PI), (2 * Math.PI + a) / (2 * Math.PI)];
}

function displayFont(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-display-family").trim();
  return v ? `${v}, system-ui, sans-serif` : "system-ui, sans-serif";
}

export interface BodyLiveryOptions {
  /** draw the race number on the nose top at this v (chassis only) */
  numberAtV?: number;
  /** v-pixel / u-pixel world size ratio at the number location (keeps glyphs unsquashed) */
  numberAspect?: number;
  /** v-range of the rising two-tone sweep (engine cover area) */
  sweep?: [number, number];
  /** v-range of the accent spine stripe along the top */
  spine?: [number, number];
  width?: number;
  height?: number;
}

export function createBodyLiveryTexture(spec: CarSpec, opts: BodyLiveryOptions = {}): THREE.CanvasTexture {
  const W = opts.width ?? 1024;
  const H = opts.height ?? 2048;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = spec.primary;
  ctx.fillRect(0, 0, W, H);

  const sweep = opts.sweep ?? [0.15, 0.5];
  for (let py = 0; py < H; py++) {
    const v = 1 - (py + 0.5) / H; // flipY: canvas top = v 1
    const rise = 0.9 * smooth(sweep[1], sweep[0], v);
    const b = -0.12 + rise;
    const [u0, u1] = belowSpan(b);
    ctx.fillStyle = spec.secondary;
    ctx.fillRect(u0 * W, py, (u1 - u0) * W, 1);
    // accent pinstripe on the boundary (both sides)
    const [p0, p1] = belowSpan(b + 0.045);
    ctx.fillStyle = spec.accent;
    ctx.fillRect(p0 * W, py, (u0 - p0) * W, 1);
    ctx.fillRect(u1 * W, py, (p1 - u1) * W, 1);
  }

  if (opts.spine) {
    const [s0, s1] = opts.spine;
    const y0 = (1 - s1) * H;
    const y1 = (1 - s0) * H;
    const half = 0.012 * W;
    ctx.fillStyle = spec.accent;
    ctx.fillRect(0.25 * W - half, y0, half * 2, y1 - y0);
  }

  if (opts.numberAtV != null && spec.number != null) {
    const aspect = opts.numberAspect ?? 3;
    const x = 0.25 * W;
    const y = (1 - opts.numberAtV) * H;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 1 / aspect);
    ctx.font = `italic 800 ${Math.round(W * 0.13)}px ${displayFont()}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const ink = inkOn(spec.primary);
    ctx.lineWidth = W * 0.012;
    ctx.strokeStyle = ink === "#ffffff" ? "#0b0c0e" : "#ffffff";
    ctx.strokeText(String(spec.number), 0, 0);
    ctx.fillStyle = ink;
    ctx.fillText(String(spec.number), 0, 0);
    ctx.restore();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
