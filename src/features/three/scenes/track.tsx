"use client";

/** Track ribbon built from a normalised CircuitLayout (shared by CircuitScene and TelemetryReplay). */
import { useMemo } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useDisposable } from "../core/hooks";
import { sectorAt, wrapFraction, type CircuitLayout } from "../lib/circuit-layout";

/** Half-extent of the track in world units (layout [-1,1] → [-S, S]). */
export const TRACK_SCALE = 50;
export const ELEVATION_EXAGGERATION = 3;
export const TRACK_WIDTH = 1.15;

export const SECTOR_COLOURS: Record<1 | 2 | 3, string> = { 1: "#ff4d6d", 2: "#2fb5ff", 3: "#ffd400" };
const ASPHALT = "#2b3039";

/** Layout frame [x, y, z(elev)] → three.js world (y-up). */
export function layoutToWorld(p: ArrayLike<number>, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(p[0] * TRACK_SCALE, (p[2] ?? 0) * TRACK_SCALE * ELEVATION_EXAGGERATION, -p[1] * TRACK_SCALE);
}

export interface TrackSamples {
  curve: THREE.CatmullRomCurve3;
  points: THREE.Vector3[];
  sides: THREE.Vector3[];
  count: number;
}

export function buildTrackSamples(layout: CircuitLayout, count = 1200): TrackSamples {
  const pts = layout.points.map((p) => layoutToWorld(p));
  const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal", 0.5);
  const points = curve.getSpacedPoints(count); // count + 1 points, last == first
  const up = new THREE.Vector3(0, 1, 0);
  const sides = points.map((_, i) => {
    const a = points[(i - 1 + count) % count];
    const b = points[(i + 1) % count];
    const t = b.clone().sub(a).normalize();
    return new THREE.Vector3().crossVectors(t, up).normalize();
  });
  return { curve, points, sides, count };
}

/**
 * Ribbon over a fraction range (wrap-aware) offset laterally. UV: u across (0..1), v along (0..1).
 * `colorAt(f)` optionally provides per-vertex colours.
 */
export function ribbon(
  s: TrackSamples,
  f0: number,
  f1: number,
  opts: { width: number; offset?: number; lift?: number; colorAt?: (f: number, i: number) => THREE.Color },
): THREE.BufferGeometry {
  const start = wrapFraction(f0);
  let span = wrapFraction(f1) - start;
  if (span <= 0) span += 1;
  if (f1 - f0 >= 1) span = 1;
  const n = Math.max(2, Math.ceil(span * s.count));
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const side = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const f = wrapFraction(start + (span * i) / n);
    const k = f * s.count;
    const i0 = Math.floor(k) % s.count;
    const i1 = (i0 + 1) % s.count;
    const t = k - Math.floor(k);
    p.lerpVectors(s.points[i0], s.points[i1], t);
    side.lerpVectors(s.sides[i0], s.sides[i1], t).normalize();
    const off = opts.offset ?? 0;
    const lift = opts.lift ?? 0;
    for (const e of [-0.5, 0.5]) {
      const d = off + e * opts.width;
      pos.push(p.x + side.x * d, p.y + lift, p.z + side.z * d);
      uv.push(e + 0.5, i / n);
      if (opts.colorAt) {
        const c = opts.colorAt(f, i);
        col.push(c.r, c.g, c.b);
      }
    }
    if (i < n) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (opts.colorAt) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Signed turn direction at fraction f (+1 = left, -1 = right). */
function turnSign(s: TrackSamples, f: number): number {
  const i = Math.floor(wrapFraction(f) * s.count);
  const a = s.points[(i - 6 + s.count) % s.count];
  const b = s.points[i];
  const c = s.points[(i + 6) % s.count];
  const t1 = b.clone().sub(a);
  const t2 = c.clone().sub(b);
  return Math.sign(t1.x * t2.z - t1.z * t2.x) || 1;
}

export function Track({
  layout,
  showSectors = true,
  showCorners = true,
  showDrs = true,
  detail = "high",
}: {
  layout: CircuitLayout;
  showSectors?: boolean;
  showCorners?: boolean;
  showDrs?: boolean;
  detail?: "high" | "low";
}) {
  const samples = useMemo(() => buildTrackSamples(layout, detail === "high" ? 1400 : 700), [layout, detail]);

  const geos = useDisposable(() => {
    const asphalt = new THREE.Color(ASPHALT);
    const sectorCol = { 1: new THREE.Color(SECTOR_COLOURS[1]), 2: new THREE.Color(SECTOR_COLOURS[2]), 3: new THREE.Color(SECTOR_COLOURS[3]) };
    const road = ribbon(samples, 0, 1, {
      width: TRACK_WIDTH,
      colorAt: (f) => {
        if (!showSectors) return asphalt;
        const sct = sectorAt(layout, f);
        return sct ? asphalt.clone().lerp(sectorCol[sct], 0.55) : asphalt;
      },
    });
    const edgeL = ribbon(samples, 0, 1, { width: 0.07, offset: -TRACK_WIDTH / 2, lift: 0.01 });
    const edgeR = ribbon(samples, 0, 1, { width: 0.07, offset: TRACK_WIDTH / 2, lift: 0.01 });
    const red = new THREE.Color("#e8202a");
    const white = new THREE.Color("#f2f4f7");
    const kerbs = layout.corners.map((c) => {
      const sign = turnSign(samples, c.fraction);
      // kerb on the outside of the corner
      return ribbon(samples, c.fraction - 0.006, c.fraction + 0.006, {
        width: 0.28,
        offset: -sign * (TRACK_WIDTH / 2 + 0.14),
        lift: 0.012,
        colorAt: (_f, i) => (Math.floor(i / 2) % 2 ? red : white),
      });
    });
    const drs = showDrs
      ? layout.drsZones.map((z) => ribbon(samples, z.startFraction, z.endFraction, { width: TRACK_WIDTH * 0.62, lift: 0.02 }))
      : [];
    const sf = ribbon(samples, -0.0025, 0.0025, { width: TRACK_WIDTH * 1.25, lift: 0.025 });
    return { road, edgeL, edgeR, kerbs, drs, sf, dispose: () => [road, edgeL, edgeR, sf, ...kerbs, ...drs].forEach((g) => g.dispose()) };
  }, [samples, layout, showSectors, showDrs]);

  const checker = useDisposable(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 16;
    const ctx = c.getContext("2d")!;
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 2; y++) {
        ctx.fillStyle = (x + y) % 2 ? "#0b0c0e" : "#ffffff";
        ctx.fillRect(x * 8, y * 8, 8, 8);
      }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    // u across the track → canvas x
    return t;
  }, []);

  const cornerLabels = useMemo(
    () =>
      showCorners
        ? layout.corners.map((c) => {
            const i = Math.floor(wrapFraction(c.fraction) * samples.count);
            const sign = turnSign(samples, c.fraction);
            const p = samples.points[i].clone().add(samples.sides[i].clone().multiplyScalar(-sign * 3.2));
            return { key: `${c.number}-${c.fraction}`, label: c.label ?? `T${c.number}`, p: [p.x, p.y + 0.5, p.z] as [number, number, number] };
          })
        : [],
    [layout.corners, samples, showCorners],
  );

  return (
    <group>
      <mesh geometry={geos.road}>
        <meshStandardMaterial vertexColors roughness={0.85} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geos.edgeL}>
        <meshBasicMaterial color="#d9dde4" side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geos.edgeR}>
        <meshBasicMaterial color="#d9dde4" side={THREE.DoubleSide} />
      </mesh>
      {geos.kerbs.map((g, i) => (
        <mesh key={`kerb-${i}`} geometry={g}>
          <meshBasicMaterial vertexColors side={THREE.DoubleSide} />
        </mesh>
      ))}
      {geos.drs.map((g, i) => (
        <mesh key={`drs-${i}`} geometry={g}>
          <meshBasicMaterial color="#2fd27a" transparent opacity={0.55} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      <mesh geometry={geos.sf}>
        <meshBasicMaterial map={checker} side={THREE.DoubleSide} />
      </mesh>
      {cornerLabels.map((c) => (
        <Html key={c.key} position={c.p} center zIndexRange={[15, 5]} style={{ pointerEvents: "none" }}>
          <span className="block border border-line-strong bg-surface-0/85 px-1 font-mono text-[10px] leading-4 text-ink-2 tabular">{c.label}</span>
        </Html>
      ))}
    </group>
  );
}

/** Dark ground plane + subtle grid under the track. */
export function TrackGround() {
  return (
    <group position={[0, -0.6, 0]}>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#0a0b0e" roughness={1} />
      </mesh>
      <gridHelper args={[200, 40, "#1c2027", "#14171c"]} position={[0, 0.01, 0]} />
    </group>
  );
}

export const TRACK_PRESETS = [
  { id: "top", label: "Top", position: [0, 165, 0.01] as [number, number, number], target: [0, 0, 0] as [number, number, number] },
  { id: "three-quarter", label: "3D", position: [70, 70, 95] as [number, number, number], target: [0, 0, 0] as [number, number, number] },
  { id: "side", label: "Low", position: [0, 22, 110] as [number, number, number], target: [0, 0, 0] as [number, number, number] },
];
