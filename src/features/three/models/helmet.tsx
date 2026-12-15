"use client";

/**
 * Procedural REPRESENTATIVE closed-face racing helmet. Livery is generated from a HelmetSpec in team colours.
 * Not a model of any real driver's helmet.
 */
import { useMemo } from "react";
import * as THREE from "three";
import { Hotspot } from "../core/hotspot";
import { useDisposable } from "../core/hooks";
import { buildSurface, surfaceQuaternion } from "../core/geometry";
import { createCarbonMaterial, createCarbonTextures, createPaintMaterial } from "../core/materials";
import type { CameraPreset, V3 } from "../core/studio-store";
import type { HelmetSpec } from "../lib/livery";
import { createHelmetLiveryTexture } from "./helmet-livery";
import { EYEPORT, VISOR, phiMax, shellAngles, shellNormal, shellPoint, type P3 } from "./helmet-shape";

/** Lift so the lowest point of the shell sits on y = 0. */
export const HELMET_LIFT = 0.86;
const C: V3 = [0, HELMET_LIFT + 0.05, 0];

export const HELMET_PRESETS: CameraPreset[] = [
  { id: "three-quarter", label: "3/4", position: [3.4, 1.9, 3.6], target: C },
  { id: "front", label: "Front", position: [0, 1.05, 5.1], target: C },
  { id: "side", label: "Side", position: [5.1, 1.05, 0], target: C },
  { id: "top", label: "Top", position: [0, 5.4, 0.6], target: C },
  { id: "detail", label: "Detail", position: [1.35, 1.25, 2.25], target: [0.1, HELMET_LIFT + 0.12, 0.55] },
];

const v3 = (p: P3) => new THREE.Vector3(p.x, p.y, p.z);
const tuple = (p: P3): V3 => [p.x, p.y, p.z];

/** Rounded-rectangle (squircle) patch over a θ/φ window of the shell. */
function patchAngles(win: { theta: readonly [number, number]; phi: readonly [number, number] }, u: number, v: number) {
  const t = 2 * v - 1;
  const w = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 5)), 1 / 5);
  const thetaMid = (win.theta[0] + win.theta[1]) / 2;
  const thetaHalf = (win.theta[1] - win.theta[0]) / 2;
  const theta = thetaMid + (2 * u - 1) * thetaHalf * w;
  const phi = win.phi[0] + (win.phi[1] - win.phi[0]) * v;
  return { theta, phi };
}

function patchOutline(win: { theta: readonly [number, number]; phi: readonly [number, number] }, offset: number, n = 96): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  // walk the squircle boundary in (u, v) space
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    const ue = 0.5 + 0.5 * Math.sign(c) * Math.pow(Math.abs(c), 2 / 5);
    const ve = 0.5 + 0.5 * Math.sign(s) * Math.pow(Math.abs(s), 2 / 5);
    const thetaMid = (win.theta[0] + win.theta[1]) / 2;
    const thetaHalf = (win.theta[1] - win.theta[0]) / 2;
    const theta = thetaMid + (2 * ue - 1) * thetaHalf;
    const phi = win.phi[0] + (win.phi[1] - win.phi[0]) * ve;
    pts.push(v3(shellPoint(theta, phi, offset)));
  }
  return pts;
}

export function HelmetModel({ spec, detail = "high", showHotspots = true }: { spec: HelmetSpec; detail?: "high" | "low"; showHotspots?: boolean }) {
  const hi = detail === "high";

  const geos = useDisposable(() => {
    const us = hi ? 160 : 96;
    const vs = hi ? 110 : 64;
    const shell = buildSurface((u, v, o) => {
      const { theta, phi } = shellAngles(u, v);
      const p = shellPoint(theta, phi);
      o.set(p.x, p.y, p.z);
    }, us, vs, { closedU: true });

    const patch = (win: { theta: readonly [number, number]; phi: readonly [number, number] }, offset: number, vFrom = 0, vTo = 1) =>
      buildSurface((u, v, o) => {
        const vv = vFrom + (vTo - vFrom) * v;
        const { theta, phi } = patchAngles(win, u, vv);
        const p = shellPoint(theta, phi, offset);
        o.set(p.x, p.y, p.z);
      }, hi ? 64 : 36, hi ? 28 : 16);

    const eyeport = patch(EYEPORT, 0.006);
    const visor = patch(VISOR, 0.032);
    const sunStrip = patch(VISOR, 0.036, 0.02, 0.17);

    const tube = (pts: THREE.Vector3[], r: number, closed = true) =>
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, "centripetal"), hi ? 220 : 120, r, hi ? 10 : 6, closed);

    const seal = tube(patchOutline(EYEPORT, 0.014), 0.016);
    const visorEdge = tube(patchOutline(VISOR, 0.032), 0.007);

    const rimPts: THREE.Vector3[] = [];
    for (let i = 0; i < 128; i++) {
      const theta = (i / 128) * Math.PI * 2 - Math.PI;
      rimPts.push(v3(shellPoint(theta, phiMax(theta) - 0.01, -0.005)));
    }
    const rim = tube(rimPts, 0.032);

    // Rear spoiler: ruled surface lifting off the upper back of the shell.
    const spoiler = buildSurface((u, v, o) => {
      const theta = Math.PI + (u - 0.5) * 1.5;
      const span = Math.cos((u - 0.5) * Math.PI * 0.9);
      const basePhi = 1.0 + 0.12 * Math.abs(u - 0.5) * 2;
      const base = v3(shellPoint(theta, basePhi, 0));
      const n = v3(shellNormal(theta, basePhi));
      const up = new THREE.Vector3(0, 1, 0);
      const tip = base.clone().add(n.multiplyScalar(0.06 + 0.1 * span)).add(up.multiplyScalar(0.05 * span));
      tip.z -= 0.06 * span;
      o.copy(base.lerp(tip, v));
    }, hi ? 48 : 24, 6);
    const gurneyPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const theta = Math.PI + (u - 0.5) * 1.5;
      const span = Math.cos((u - 0.5) * Math.PI * 0.9);
      const basePhi = 1.0 + 0.12 * Math.abs(u - 0.5) * 2;
      const base = v3(shellPoint(theta, basePhi, 0));
      const n = v3(shellNormal(theta, basePhi));
      const tip = base.add(n.multiplyScalar(0.06 + 0.1 * span)).add(new THREE.Vector3(0, 0.05 * span, -0.06 * span));
      gurneyPts.push(tip);
    }
    const gurney = tube(gurneyPts, 0.012, false);

    const disc = new THREE.CylinderGeometry(1, 1, 1, hi ? 40 : 20);
    const box = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
    const capsule = new THREE.CapsuleGeometry(0.5, 1, 4, hi ? 12 : 8);
    return [shell, eyeport, visor, sunStrip, seal, visorEdge, rim, spoiler, gurney, disc, box, capsule];
  }, [hi]);
  const [shell, eyeport, visor, sunStrip, seal, visorEdge, rim, spoiler, gurney, disc, box, capsule] = geos;

  const livery = useDisposable(() => createHelmetLiveryTexture(spec, hi ? 1024 : 512), [spec.base, spec.accent, spec.stripe, spec.number, spec.code, hi]);

  const mats = useDisposable(() => {
    const carbonTex = createCarbonTextures(hi ? 256 : 128);
    const carbon = createCarbonMaterial(carbonTex, 3);
    carbonTex.dispose();
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: spec.visorTint,
      metalness: 0.55,
      roughness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.9,
      iridescence: 0.55,
      iridescenceIOR: 1.6,
      iridescenceThicknessRange: [220, 520],
      envMapIntensity: 1.6,
      side: THREE.DoubleSide,
    });
    const liner = new THREE.MeshStandardMaterial({ color: "#121316", roughness: 1, side: THREE.BackSide });
    const eyeportMat = new THREE.MeshStandardMaterial({ color: "#050506", roughness: 0.95 });
    const rubber = new THREE.MeshStandardMaterial({ color: "#0d0d0f", roughness: 0.75, metalness: 0 });
    const accentPaint = createPaintMaterial(spec.accent);
    const grille = new THREE.MeshStandardMaterial({ color: "#1b1d22", roughness: 0.6, metalness: 0.6 });
    carbon.side = THREE.DoubleSide;
    return [carbon, visorMat, liner, eyeportMat, rubber, accentPaint, grille];
  }, [spec.visorTint, spec.accent, hi]);
  const [carbon, visorMat, liner, eyeportMat, rubber, accentPaint, grille] = mats;

  const shellMat = useDisposable(() => createPaintMaterial("#ffffff", { map: livery }), [livery]);

  // Surface-mounted parts (memoised transforms).
  const parts = useMemo(() => {
    const at = (theta: number, phi: number, offset: number, forward: THREE.Vector3 = new THREE.Vector3(0, 0, 1)) => {
      const p = v3(shellPoint(theta, phi, offset));
      const n = v3(shellNormal(theta, phi));
      return { position: p, quaternion: surfaceQuaternion(n, forward), normal: n };
    };
    const pivots = [-1, 1].map((s) => at(s * 1.3, 1.44, 0.03, new THREE.Vector3(0, 1, 0)));
    const browIntakes = [-1, 1].map((s) => at(s * 0.24, 0.8, 0.005, new THREE.Vector3(0, -0.2, 1)));
    const chinVents = [1.93, 2.02, 2.1].map((phi) => at(0, phi, 0.004, new THREE.Vector3(1, 0, 0)));
    const hans = [-1, 1].map((s) => at(s * (Math.PI - 0.95), 2.08, 0, new THREE.Vector3(0, 1, 0)));
    return { pivots, browIntakes, chinVents, hans };
  }, []);

  const hs = useMemo(() => {
    const visorP = shellPoint(0, 1.42, 0.09);
    const spoilerP = shellPoint(Math.PI, 0.9, 0.2);
    const intakeP = shellPoint(0.24, 0.8, 0.08);
    const hansP = shellPoint(Math.PI - 0.95, 2.08, 0.14);
    return {
      visor: { p: tuple(visorP), n: tuple(shellNormal(0, 1.42)) },
      spoiler: { p: tuple(spoilerP), n: tuple(shellNormal(Math.PI, 0.9)) },
      intake: { p: tuple(intakeP), n: tuple(shellNormal(0.24, 0.8)) },
      hans: { p: tuple(hansP), n: tuple(shellNormal(Math.PI - 0.95, 2.08)) },
    };
  }, []);

  return (
    <group position={[0, HELMET_LIFT, 0]}>
      <mesh geometry={shell} material={shellMat} />
      <mesh geometry={shell} material={liner} />
      <mesh geometry={eyeport} material={eyeportMat} />
      <mesh geometry={seal} material={rubber} />
      <mesh geometry={visor} material={visorMat} renderOrder={2} />
      <mesh geometry={visorEdge} material={visorMat} renderOrder={2} />
      <mesh geometry={sunStrip} material={accentPaint} />
      <mesh geometry={rim} material={rubber} />
      <mesh geometry={spoiler} material={carbon} />
      <mesh geometry={gurney} material={carbon} />

      {parts.pivots.map((p, i) => (
        <group key={`pivot-${i}`} position={p.position} quaternion={p.quaternion}>
          <mesh geometry={disc} material={carbon} scale={[0.1, 0.035, 0.1]} />
          <mesh geometry={disc} material={grille} scale={[0.04, 0.05, 0.04]} position={[0, 0.01, 0]} />
        </group>
      ))}
      {parts.browIntakes.map((p, i) => (
        <group key={`intake-${i}`} position={p.position} quaternion={p.quaternion}>
          <mesh geometry={capsule} material={carbon} scale={[0.09, 0.05, 0.09]} rotation-x={Math.PI / 2} position={[0, 0.02, 0]} />
          <mesh geometry={box} material={eyeportMat} scale={[0.07, 0.02, 0.02]} position={[0, 0.03, 0.07]} />
        </group>
      ))}
      {parts.chinVents.map((p, i) => (
        <group key={`vent-${i}`} position={p.position} quaternion={p.quaternion}>
          <mesh geometry={capsule} material={grille} scale={[0.028, 0.02, 0.028]} rotation-z={Math.PI / 2} />
        </group>
      ))}
      {parts.hans.map((p, i) => (
        <group key={`hans-${i}`} position={p.position} quaternion={p.quaternion}>
          <mesh geometry={disc} material={carbon} scale={[0.06, 0.03, 0.06]} />
          <mesh geometry={disc} material={grille} scale={[0.028, 0.12, 0.028]} position={[0, 0.06, 0]} />
          <mesh geometry={box} material={rubber} scale={[0.07, 0.025, 0.05]} position={[0, 0.12, 0]} />
        </group>
      ))}

      {showHotspots && (
        <>
          <Hotspot
            id="visor"
            index={1}
            position={hs.visor.p}
            normal={hs.visor.n}
            label="Visor"
            description="A polycarbonate visor seals against the eyeport to keep out wind, debris and rain. Thin tear-off films are layered on top so the driver can pull one away mid-session to restore a clear view; tinted visors cut glare in bright conditions."
          />
          <Hotspot
            id="spoiler"
            index={2}
            position={hs.spoiler.p}
            normal={hs.spoiler.n}
            label="Rear spoiler / Gurney"
            description="The rear spoiler and its small Gurney lip shape the airflow leaving the top of the helmet. At racing speeds this reduces lift and buffeting, keeping the driver's head steadier in the turbulent air above the cockpit."
          />
          <Hotspot
            id="intake"
            index={3}
            position={hs.intake.p}
            normal={hs.intake.n}
            label="Air intakes"
            description="Brow and chin intakes feed air through internal channels in the liner to ventilate the head and help keep the visor from misting, while filters and baffles stop debris from entering."
          />
          <Hotspot
            id="hans"
            index={4}
            position={hs.hans.p}
            normal={hs.hans.n}
            label="HANS anchors"
            description="Anchor posts on each side of the shell clip to tethers from the HANS (Head And Neck Support) device worn on the shoulders. In a heavy impact the tethers limit how far the head can move relative to the torso, reducing neck loads. Its use is mandatory in FIA single-seater racing."
          />
        </>
      )}
    </group>
  );
}
