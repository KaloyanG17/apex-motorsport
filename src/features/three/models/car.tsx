"use client";

/**
 * Procedural REPRESENTATIVE open-wheel single-seater (generic modern silhouette, not any team's car).
 * Front = +Z, up = +Y, units ≈ metres (F1 baseline; F2/F3 are scaled variants).
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Hotspot } from "../core/hotspot";
import { useDisposable } from "../core/hooks";
import { buildLoft, buildPlate, buildSurface, buildWingElement, strutTransform, type LoftSection } from "../core/geometry";
import { createCarbonMaterial, createCarbonTextures, createPaintMaterial } from "../core/materials";
import type { CameraPreset, V3 } from "../core/studio-store";
import { TYRE_COMPOUND_COLOURS, type CarSpec, type ChampionshipCodeLite } from "../lib/livery";
import { createBodyLiveryTexture } from "./car-livery";

export interface CarDims {
  /** length / width scale vs the F1 baseline */
  L: number;
  W: number;
  wheelR: number;
  frontTyreW: number;
  rearTyreW: number;
}

/** Generic proportions: F2/F3 cars are smaller and lighter than F1; values are approximate. */
export const CAR_DIMS: Record<ChampionshipCodeLite, CarDims> = {
  F1: { L: 1, W: 1, wheelR: 0.36, frontTyreW: 0.3, rearTyreW: 0.38 },
  F2: { L: 0.93, W: 0.95, wheelR: 0.34, frontTyreW: 0.28, rearTyreW: 0.35 },
  F3: { L: 0.85, W: 0.9, wheelR: 0.31, frontTyreW: 0.25, rearTyreW: 0.31 },
};

const T: V3 = [0, 0.45, 0];
export const CAR_PRESETS: CameraPreset[] = [
  { id: "three-quarter", label: "3/4", position: [5.2, 2.4, 5.6], target: T },
  { id: "front", label: "Front", position: [0, 1.1, 7.4], target: T },
  { id: "side", label: "Side", position: [8, 1.2, 0], target: T },
  { id: "top", label: "Top", position: [0, 9.5, 0.4], target: [0, 0, 0] },
  { id: "detail", label: "Detail", position: [-1.6, 1.6, -4.4], target: [0, 0.8, -2.4] },
];

const CHASSIS: LoftSection[] = [
  { z: -2.45, w: 0.16, h: 0.2, y: 0.42, n: 2.6 },
  { z: -2.0, w: 0.28, h: 0.34, y: 0.45, n: 2.8 },
  { z: -1.3, w: 0.46, h: 0.5, y: 0.5, n: 3 },
  { z: -0.6, w: 0.66, h: 0.62, y: 0.52, n: 3.4 },
  { z: 0.1, w: 0.72, h: 0.58, y: 0.5, n: 3.4 },
  { z: 0.7, w: 0.62, h: 0.52, y: 0.48, n: 3.4 },
  { z: 1.2, w: 0.5, h: 0.44, y: 0.44, n: 3 },
  { z: 1.8, w: 0.36, h: 0.3, y: 0.36, n: 2.6 },
  { z: 2.4, w: 0.24, h: 0.16, y: 0.29, n: 2.4 },
  { z: 2.85, w: 0.14, h: 0.09, y: 0.24, n: 2.2 },
];
const AIRBOX: LoftSection[] = [
  { z: -1.0, w: 0.12, h: 0.08, y: 0.8, n: 2.4 },
  { z: -0.6, w: 0.24, h: 0.2, y: 0.86, n: 2.6 },
  { z: -0.25, w: 0.26, h: 0.22, y: 0.92, n: 2.6 },
  { z: -0.05, w: 0.22, h: 0.15, y: 0.94, n: 2.4 },
];
const sidepod = (s: 1 | -1): LoftSection[] => [
  { z: -1.95, w: 0.08, h: 0.1, y: 0.26, x: s * 0.26, n: 2.6 },
  { z: -1.5, w: 0.18, h: 0.18, y: 0.3, x: s * 0.36, n: 3 },
  { z: -0.8, w: 0.32, h: 0.3, y: 0.36, x: s * 0.48, n: 3.6, flatBottom: 0.3 },
  { z: -0.1, w: 0.36, h: 0.36, y: 0.4, x: s * 0.53, n: 3.8, flatBottom: 0.3 },
  { z: 0.28, w: 0.3, h: 0.3, y: 0.42, x: s * 0.52, n: 3.8, flatBottom: 0.3 },
];

/** Front wing elements: [y, z(leading edge), chord, span, aoa]. */
const FW: [number, number, number, number, number][] = [
  [0.1, 2.98, 0.3, 1.9, 0.04],
  [0.15, 2.74, 0.2, 1.78, 0.3],
  [0.21, 2.6, 0.17, 1.68, 0.5],
  [0.27, 2.5, 0.14, 1.58, 0.72],
];

const FRONT_AXLE = 1.75;
const REAR_AXLE = -1.85;
const TRACK = 0.8;
const DRS_CLOSED = 0.62;
const DRS_OPEN = 0.12;
const FLAP_CHORD = 0.22;
const FLAP_TE: V3 = [0, 1.0, -2.8];

function Strut({ a, b, r, geometry, material }: { a: V3; b: V3; r: number; geometry: THREE.BufferGeometry; material: THREE.Material }) {
  const t = useMemo(() => strutTransform(new THREE.Vector3(...a), new THREE.Vector3(...b)), [a, b]);
  return <mesh geometry={geometry} material={material} position={t.position} quaternion={t.quaternion} scale={[r, t.length, r]} />;
}

export function CarModel({
  spec,
  championship = "F1",
  drsOpen = false,
  detail = "high",
  showHotspots = true,
}: {
  spec: CarSpec;
  championship?: ChampionshipCodeLite;
  drsOpen?: boolean;
  detail?: "high" | "low";
  showHotspots?: boolean;
}) {
  const hi = detail === "high";
  const dims = CAR_DIMS[championship] ?? CAR_DIMS.F1;
  const invalidate = useThree((s) => s.invalidate);

  // ── geometry (memoised, disposed on unmount) ──
  const geos = useDisposable(() => {
    const radial = hi ? 56 : 32;
    const seg = hi ? 90 : 48;
    const chassis = buildLoft(CHASSIS, radial, seg);
    const airbox = buildLoft(AIRBOX, radial, hi ? 24 : 12);
    const podL = buildLoft(sidepod(-1), radial, hi ? 40 : 20);
    const podR = buildLoft(sidepod(1), radial, hi ? 40 : 20);

    const floorShape = new THREE.Shape();
    const fpts: [number, number][] = [
      [0.22, 1.35], [0.45, 0.95], [0.78, 0.55], [0.8, -1.2], [0.7, -1.55], [0.52, -2.45],
      [-0.52, -2.45], [-0.7, -1.55], [-0.8, -1.2], [-0.78, 0.55], [-0.45, 0.95], [-0.22, 1.35],
    ];
    fpts.forEach(([x, z], i) => (i === 0 ? floorShape.moveTo(x, z) : floorShape.lineTo(x, z)));
    floorShape.closePath();
    const floor = new THREE.ExtrudeGeometry(floorShape, { depth: 0.025, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.006, bevelSegments: 2 });
    floor.rotateX(Math.PI / 2); // shape y → world z, extrusion → downward
    floor.translate(0, 0.07, 0);
    floor.computeVertexNormals();

    // Diffuser ramp + strakes
    const diffuser = buildSurface((u, v, o) => {
      const x = (u - 0.5) * 1.0;
      const z = -1.55 - v * 0.95;
      const y = 0.075 + Math.pow(v, 1.6) * 0.27;
      o.set(x, y, z);
    }, 16, 12);

    const frontWing = FW.map(([, , chord, span, aoa], i) => buildWingElement(span, chord, { aoa, camber: 0.08 + i * 0.02, thickness: 0.09 }));
    const endplate = buildPlate([[3.02, 0.05], [2.36, 0.05], [2.34, 0.36], [2.56, 0.38], [3.02, 0.2]], 0.014);

    const rearMain = buildWingElement(1.0, 0.32, { aoa: 0.12, camber: 0.1 });
    const flap = buildWingElement(0.98, FLAP_CHORD, { aoa: 0, camber: 0.12, thickness: 0.1 });
    flap.translate(0, 0, FLAP_CHORD); // trailing edge at origin → pivot
    const beam = buildWingElement(0.86, 0.2, { aoa: 0.22, camber: 0.08 });
    const rearPlate = buildPlate([[-2.32, 0.46], [-2.88, 0.46], [-2.94, 1.08], [-2.36, 1.06]], 0.016);
    const swanNeck = buildPlate([[-2.5, 0.42], [-2.64, 0.42], [-2.74, 0.9], [-2.6, 0.92]], 0.03);
    const fin = buildPlate([[-0.78, 0.9], [-2.3, 0.64], [-2.34, 0.96], [-1.0, 0.99]], 0.012);

    const haloHoop = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        [[-0.36, 0.72, -0.08], [-0.39, 0.88, 0.24], [-0.3, 0.95, 0.58], [0, 0.97, 0.76], [0.3, 0.95, 0.58], [0.39, 0.88, 0.24], [0.36, 0.72, -0.08]].map(
          (p) => new THREE.Vector3(...(p as V3)),
        ),
        false,
        "centripetal",
      ),
      hi ? 96 : 48,
      0.035,
      hi ? 12 : 8,
      false,
    );
    const haloPost = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.66, 1.05), new THREE.Vector3(0, 0.84, 0.93), new THREE.Vector3(0, 0.97, 0.76)]),
      24,
      0.032,
      hi ? 12 : 8,
      false,
    );

    // Tyre: lathe of a rounded rectangle profile (axis along X after rotation).
    const tyre = (R: number, w: number) => {
      const rimR = R * 0.66;
      const c = 0.06 * R / 0.36;
      const prof: THREE.Vector2[] = [];
      prof.push(new THREE.Vector2(rimR, -w / 2));
      const steps = hi ? 8 : 4;
      for (let i = 0; i <= steps; i++) {
        const a = -Math.PI / 2 + (i / steps) * (Math.PI / 2);
        prof.push(new THREE.Vector2(R - c + Math.cos(a) * c, -w / 2 + c + Math.sin(a) * c));
      }
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * (Math.PI / 2);
        prof.push(new THREE.Vector2(R - c + Math.cos(a) * c, w / 2 - c + Math.sin(a) * c));
      }
      prof.push(new THREE.Vector2(rimR, w / 2));
      const g = new THREE.LatheGeometry(prof, hi ? 64 : 32);
      g.rotateZ(Math.PI / 2);
      return g;
    };
    const tyreF = tyre(dims.wheelR, dims.frontTyreW);
    const tyreR = tyre(dims.wheelR, dims.rearTyreW);
    const ring = new THREE.RingGeometry(dims.wheelR * 0.78, dims.wheelR * 0.82, hi ? 64 : 32);
    ring.rotateY(Math.PI / 2);
    const coverRing = new THREE.RingGeometry(dims.wheelR * 0.18, dims.wheelR * 0.66, hi ? 48 : 24);
    coverRing.rotateY(Math.PI / 2);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, hi ? 24 : 12);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const sphere = new THREE.SphereGeometry(1, hi ? 32 : 16, hi ? 24 : 12);
    const disc = new THREE.CircleGeometry(1, hi ? 40 : 20);

    return [chassis, airbox, podL, podR, floor, diffuser, ...frontWing, endplate, rearMain, flap, beam, rearPlate, swanNeck, fin, haloHoop, haloPost, tyreF, tyreR, ring, coverRing, cyl, box, sphere, disc];
  }, [hi, championship]);

  const [chassis, airbox, podL, podR, floor, diffuser, fw0, fw1, fw2, fw3, endplate, rearMain, flap, beam, rearPlate, swanNeck, fin, haloHoop, haloPost, tyreF, tyreR, ring, coverRing, cyl, box, sphere, disc] = geos;
  const frontWing = [fw0, fw1, fw2, fw3];

  // ── livery textures + materials ──
  const textures = useDisposable(() => {
    // number at nose z≈2.1 → loft v ≈ (7 + 0.5)/9; aspect ≈ v-texel / u-texel world size there
    const chassisTex = createBodyLiveryTexture(spec, { numberAtV: 7.5 / 9, numberAspect: 3.1, sweep: [0.12, 0.45], spine: [0.5, 0.78] });
    const bodyTex = createBodyLiveryTexture(spec, { width: 512, height: 512, sweep: [0.2, 0.8] });
    return [chassisTex, bodyTex];
  }, [spec.primary, spec.secondary, spec.accent, spec.number]);
  const [chassisTex, bodyTex] = textures;

  const mats = useDisposable(() => {
    const ct = createCarbonTextures(hi ? 256 : 128);
    const carbon = createCarbonMaterial(ct, 5);
    carbon.side = THREE.DoubleSide;
    ct.dispose();
    const chassisPaint = createPaintMaterial("#fff", { map: chassisTex });
    const bodyPaint = createPaintMaterial("#fff", { map: bodyTex });
    const primary = createPaintMaterial(spec.primary);
    primary.side = THREE.DoubleSide;
    const secondary = createPaintMaterial(spec.secondary);
    secondary.side = THREE.DoubleSide;
    const accent = createPaintMaterial(spec.accent);
    accent.side = THREE.DoubleSide;
    const rubber = new THREE.MeshStandardMaterial({ color: "#121214", roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
    const rim = new THREE.MeshStandardMaterial({ color: "#2a2d33", roughness: 0.3, metalness: 0.85 });
    const black = new THREE.MeshStandardMaterial({ color: "#050506", roughness: 0.9 });
    const compound = new THREE.MeshStandardMaterial({
      color: TYRE_COMPOUND_COLOURS[spec.tyreCompound ?? "SOFT"],
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const rainLight = new THREE.MeshStandardMaterial({ color: "#ff1a1a", emissive: "#ff1a1a", emissiveIntensity: 2.2 });
    const helmet = new THREE.MeshPhysicalMaterial({ color: "#e8e9ec", roughness: 0.25, clearcoat: 1 });
    return [carbon, chassisPaint, bodyPaint, primary, secondary, accent, rubber, rim, black, compound, rainLight, helmet];
  }, [chassisTex, bodyTex, spec.primary, spec.secondary, spec.accent, spec.tyreCompound, hi]);
  const [carbon, chassisPaint, bodyPaint, primary, secondary, accent, rubber, rim, black, compound, rainLight, helmet] = mats;

  // ── DRS flap animation ──
  const flapRef = useRef<THREE.Group>(null);
  const drsTarget = drsOpen ? DRS_OPEN : DRS_CLOSED;
  useEffect(() => invalidate(), [drsTarget, invalidate]);
  useFrame((_, dt) => {
    const g = flapRef.current;
    if (!g) return;
    const diff = drsTarget - g.rotation.x;
    if (Math.abs(diff) < 1e-3) {
      g.rotation.x = drsTarget;
      return;
    }
    g.rotation.x += diff * Math.min(1, dt * 9);
    invalidate();
  });

  // ── suspension pick-up points (F1 baseline coordinates) ──
  const struts = useMemo(() => {
    const list: [V3, V3, number][] = [];
    for (const s of [-1, 1]) {
      const fx = s * (TRACK - 0.13);
      // front: lower & upper wishbones, pushrod, track rod
      list.push([[s * 0.17, 0.3, FRONT_AXLE + 0.22], [fx, 0.24, FRONT_AXLE], 0.016]);
      list.push([[s * 0.17, 0.3, FRONT_AXLE - 0.28], [fx, 0.24, FRONT_AXLE], 0.016]);
      list.push([[s * 0.2, 0.5, FRONT_AXLE + 0.18], [fx, 0.48, FRONT_AXLE], 0.015]);
      list.push([[s * 0.2, 0.5, FRONT_AXLE - 0.25], [fx, 0.48, FRONT_AXLE], 0.015]);
      list.push([[s * 0.16, 0.56, FRONT_AXLE - 0.05], [fx - s * 0.04, 0.27, FRONT_AXLE + 0.02], 0.013]);
      list.push([[s * 0.15, 0.38, FRONT_AXLE + 0.1], [fx, 0.36, FRONT_AXLE + 0.1], 0.011]);
      // rear
      const rx = s * (TRACK - 0.17);
      list.push([[s * 0.16, 0.28, REAR_AXLE + 0.35], [rx, 0.22, REAR_AXLE], 0.017]);
      list.push([[s * 0.14, 0.28, REAR_AXLE - 0.25], [rx, 0.22, REAR_AXLE], 0.017]);
      list.push([[s * 0.16, 0.5, REAR_AXLE + 0.3], [rx, 0.5, REAR_AXLE], 0.015]);
      list.push([[s * 0.14, 0.5, REAR_AXLE - 0.2], [rx, 0.5, REAR_AXLE], 0.015]);
      list.push([[s * 0.15, 0.36, REAR_AXLE - 0.1], [rx, 0.36, REAR_AXLE - 0.12], 0.012]);
    }
    return list;
  }, []);

  const wheels = useMemo(
    () =>
      [
        { x: TRACK, z: FRONT_AXLE, front: true },
        { x: -TRACK, z: FRONT_AXLE, front: true },
        { x: TRACK + 0.02, z: REAR_AXLE, front: false },
        { x: -TRACK - 0.02, z: REAR_AXLE, front: false },
      ].map((w) => ({ ...w, x: w.x * dims.W, z: w.z * dims.L })),
    [dims.W, dims.L],
  );

  const bodyScale: V3 = [dims.W, (dims.W + dims.L) / 2, dims.L];

  return (
    <group>
      {/* Body (scaled per championship variant) */}
      <group scale={bodyScale}>
        <mesh geometry={chassis} material={chassisPaint} />
        <mesh geometry={airbox} material={chassisPaint} />
        <mesh geometry={disc} material={black} position={[0, 0.935, -0.035]} scale={[0.085, 0.055, 1]} />
        <mesh geometry={podL} material={bodyPaint} />
        <mesh geometry={podR} material={bodyPaint} />
        {[-1, 1].map((s) => (
          <mesh key={`inlet-${s}`} geometry={disc} material={black} position={[s * 0.52, 0.43, 0.285]} scale={[0.13, 0.12, 1]} />
        ))}
        {/* cockpit opening, coaming, generic driver helmet */}
        <mesh geometry={disc} material={black} position={[0, 0.775, 0.42]} rotation={[-Math.PI / 2 + 0.12, 0, 0]} scale={[0.2, 0.42, 1]} />
        <mesh geometry={sphere} material={helmet} position={[0, 0.84, 0.2]} scale={[0.115, 0.12, 0.13]} />
        <mesh geometry={box} material={carbon} position={[0, 0.82, 0.02]} scale={[0.3, 0.1, 0.14]} />
        <mesh geometry={fin} material={primary} />
        <mesh geometry={floor} material={carbon} />
        <mesh geometry={diffuser} material={carbon} />
        {[-0.36, -0.12, 0.12, 0.36].map((x) => (
          <mesh key={`strake-${x}`} geometry={box} material={carbon} position={[x, 0.17, -2.05]} scale={[0.008, 0.2, 0.75]} rotation-x={-0.32} />
        ))}

        {/* front wing */}
        {FW.map(([y, z], i) => (
          <mesh key={`fw-${i}`} geometry={frontWing[i]} material={i === 0 ? carbon : i === 3 ? accent : secondary} position={[0, y, z]} />
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`fep-${s}`} geometry={endplate} material={primary} position={[s * 0.96, 0, 0]} />
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`pylon-${s}`} geometry={box} material={carbon} position={[s * 0.09, 0.17, 2.66]} scale={[0.012, 0.13, 0.3]} />
        ))}

        {/* halo */}
        <mesh geometry={haloHoop} material={primary} />
        <mesh geometry={haloPost} material={primary} />

        {/* mirrors */}
        {[-1, 1].map((s) => (
          <group key={`mirror-${s}`}>
            <mesh geometry={box} material={primary} position={[s * 0.5, 0.74, 0.88]} scale={[0.15, 0.06, 0.05]} />
            <Strut a={[s * 0.3, 0.66, 0.86]} b={[s * 0.44, 0.73, 0.88]} r={0.01} geometry={cyl} material={carbon} />
          </group>
        ))}

        {/* rear wing, DRS flap, beam wing, swan neck, rain light */}
        <mesh geometry={rearMain} material={carbon} position={[0, 0.8, -2.38]} />
        <group ref={flapRef} position={FLAP_TE} rotation-x={DRS_CLOSED}>
          <mesh geometry={flap} material={secondary} />
        </group>
        <mesh geometry={beam} material={carbon} position={[0, 0.42, -2.42]} />
        {[-1, 1].map((s) => (
          <mesh key={`rep-${s}`} geometry={rearPlate} material={primary} position={[s * 0.51, 0, 0]} />
        ))}
        <mesh geometry={swanNeck} material={carbon} />
        <mesh geometry={box} material={rainLight} position={[0, 0.38, -2.48]} scale={[0.1, 0.05, 0.02]} />

        {/* suspension */}
        {struts.map(([a, b, r], i) => (
          <Strut key={`s-${i}`} a={a} b={b} r={r} geometry={cyl} material={carbon} />
        ))}
      </group>

      {/* Wheels (not scaled: true radii per variant) */}
      {wheels.map((w, i) => {
        const width = w.front ? dims.frontTyreW : dims.rearTyreW;
        const out = Math.sign(w.x);
        return (
          <group key={`wheel-${i}`} position={[w.x, dims.wheelR, w.z]}>
            <mesh geometry={w.front ? tyreF : tyreR} material={rubber} />
            <mesh geometry={cyl} material={rim} rotation-z={Math.PI / 2} scale={[dims.wheelR * 0.66, width * 0.92, dims.wheelR * 0.66]} />
            {[-1, 1].map((side) => (
              <mesh key={side} geometry={ring} material={compound} position={[side * (width / 2 + 0.003), 0, 0]} />
            ))}
            <mesh geometry={coverRing} material={carbon} position={[out * (width / 2 - 0.02), 0, 0]} />
            <mesh geometry={cyl} material={rim} rotation-z={Math.PI / 2} position={[out * (width / 2 - 0.01), 0, 0]} scale={[dims.wheelR * 0.16, 0.05, dims.wheelR * 0.16]} />
            {/* brake duct drum */}
            <mesh geometry={cyl} material={carbon} rotation-z={Math.PI / 2} position={[-out * (width / 2 + 0.05), 0, 0]} scale={[dims.wheelR * 0.55, 0.12, dims.wheelR * 0.55]} />
          </group>
        );
      })}

      {showHotspots && (
        <>
          <group scale={bodyScale}>
            <Hotspot id="front-wing" index={1} position={[0.55, 0.42, 2.8]} normal={[0.3, 0.6, 1]} label="Front wing"
              description="The front wing generates downforce at the front axle and, just as importantly, conditions the airflow for everything behind it — steering the wake of the front tyres away from the floor. Adjustable flap angles let engineers tune front-to-rear aerodynamic balance." />
            <Hotspot id="halo" index={2} position={[0, 1.08, 0.72]} normal={[0, 1, 0.3]} label="Halo"
              description="A titanium cockpit-protection structure, mandatory in F1 and FIA F2 since 2018 and in FIA F3 since its first season in 2019. It is designed to deflect large debris and withstand loads equivalent to several tonnes, protecting the driver's head." />
            <Hotspot id="sidepod" index={3} position={[0.72, 0.62, 0.25]} normal={[1, 0.4, 0.6]} label="Sidepod & inlet"
              description="The sidepod inlets feed air to the radiators and coolers housed inside; the bodywork then shapes how that air — and the flow around the car — travels toward the rear. Inlet size is a trade-off between cooling capacity and aerodynamic drag." />
            <Hotspot id="rear-wing" index={4} position={[0.3, 1.2, -2.62]} normal={[0, 1, -0.6]} label="Rear wing & DRS"
              description="The rear wing produces rear downforce. DRS (Drag Reduction System) opens the upper flap in designated zones when a driver is within the permitted gap to the car ahead, cutting drag for higher straight-line speed. Use the DRS toggle to see the flap move." />
            <Hotspot id="floor" index={5} position={[0.35, 0.36, -2.5]} normal={[0, -0.1, -1]} label="Floor & diffuser"
              description="Under the car, shaped floor channels and the rear diffuser accelerate airflow to create low pressure — 'ground effect' — which pulls the car onto the track. On modern cars the floor is a primary source of downforce." />
          </group>
          <Hotspot id="tyres" index={6} position={[TRACK * dims.W + 0.25, dims.wheelR * 2 + 0.06, FRONT_AXLE * dims.L]} normal={[1, 0.6, 0]} label="Tyres"
            description="Slick tyres come in several dry compounds identified by sidewall colour — typically red (soft), yellow (medium) and white (hard) — plus treaded intermediate and wet tyres. Softer compounds give more grip but wear faster. Shown here with a soft-compound marking for illustration." />
        </>
      )}
    </group>
  );
}
