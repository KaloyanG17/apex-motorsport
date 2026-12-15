"use client";

/**
 * Generates the representative helmet livery as a CanvasTexture in the shell's UV space.
 * The pattern is evaluated per texel in 3D (on the unit direction), so stripes stay even over the crown.
 * It is a GENERIC design in team colours — not a reproduction of any driver's real helmet.
 */
import * as THREE from "three";
import { hexToRgb, inkOn } from "../lib/livery";
import type { HelmetSpec } from "../lib/livery";
import { dirFromAngles, shellAngles } from "./helmet-shape";

const smooth = (e0: number, e1: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Coverage (0..1) of a band |value| < half, anti-aliased by `aa`. */
const band = (value: number, half: number, aa: number) => 1 - smooth(half - aa, half + aa, Math.abs(value));

function displayFont(): string {
  if (typeof window === "undefined") return "system-ui, sans-serif";
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-display-family").trim();
  return v ? `${v}, system-ui, sans-serif` : "system-ui, sans-serif";
}

export function createHelmetLiveryTexture(spec: HelmetSpec, width = 1024): THREE.CanvasTexture {
  const W = width;
  const H = width / 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const base = hexToRgb(spec.base);
  const accent = hexToRgb(spec.accent);
  const stripe = hexToRgb(spec.stripe);
  const aa = 2.2 / W; // ≈ 1–2 texels in direction units

  for (let py = 0; py < H; py++) {
    const v = (py + 0.5) / H;
    for (let px = 0; px < W; px++) {
      const u = (px + 0.5) / W;
      const { theta, phi } = shellAngles(u, v);
      const d = dirFromAngles(theta, phi);
      let r = base[0], g = base[1], b = base[2];
      const paint = (c: [number, number, number], k: number) => {
        if (k <= 0) return;
        r += (c[0] - r) * k;
        g += (c[1] - g) * k;
        b += (c[2] - b) * k;
      };
      // lower band rising toward the chin
      const lowerEdge = -0.36 + 0.2 * d.z;
      paint(accent, 1 - smooth(lowerEdge - aa * 1.5, lowerEdge + aa * 1.5, d.y));
      // swept side flash: centre line high at the back, low at the front
      const sideMask = smooth(0.18, 0.32, Math.abs(d.x)) * (1 - smooth(0.35, 0.6, d.z));
      const swoosh = d.y - (0.12 - 0.42 * d.z);
      paint(stripe, band(swoosh, 0.055, aa) * sideMask);
      paint(accent, band(swoosh + 0.1, 0.018, aa) * sideMask);
      // crown: central stripe + twin pinstripes front-to-back
      const crown = smooth(-0.05, 0.12, d.y);
      paint(stripe, band(d.x, 0.085, aa) * crown);
      paint(accent, band(Math.abs(d.x) - 0.125, 0.012, aa) * crown);
      // top roundel
      paint(accent, smooth(0.955 - aa, 0.955 + aa, d.y));
      paint(stripe, smooth(0.985 - aa, 0.985 + aa, d.y));
      const k = (py * W + px) * 4;
      img.data[k] = r;
      img.data[k + 1] = g;
      img.data[k + 2] = b;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const font = displayFont();
  // Number on both sides (θ = ±π/2 → u = 0.25 / 0.75), below the side flash.
  if (spec.number != null) {
    const ink = inkOn(spec.base);
    ctx.save();
    ctx.font = `italic 800 ${Math.round(H * 0.13)}px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink;
    ctx.strokeStyle = spec.accent;
    ctx.lineWidth = H * 0.008;
    for (const u of [0.19, 0.81]) {
      const x = u * W;
      const y = H * 0.66;
      ctx.strokeText(String(spec.number), x, y);
      ctx.fillText(String(spec.number), x, y);
    }
    ctx.restore();
  }
  // Driver code across the back (u = 0/1 seam: draw twice so both halves render).
  if (spec.code) {
    ctx.save();
    ctx.font = `italic 700 ${Math.round(H * 0.075)}px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = inkOn(spec.base);
    for (const x of [0, W]) ctx.fillText(spec.code, x, H * 0.5);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false; // canvas row 0 = v 0 = crown
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
