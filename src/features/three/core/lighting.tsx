"use client";

import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { useDisposable } from "./hooks";

const BG = "#07080a";

/**
 * Dark photo-studio: procedural environment built from Lightformers (no HDR download) for soft
 * reflections + a key / rim / fill rig for direct highlights. Scale-agnostic (`scale` = model size in units).
 */
export function StudioLighting({ scale = 1, floorY = 0, shadows = true, shadowKey }: { scale?: number; floorY?: number; shadows?: boolean; shadowKey?: string | number }) {
  return (
    <>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, scale * 5, scale * 14]} />
      <ambientLight intensity={0.08} />
      {/* key */}
      <directionalLight position={[4 * scale, 6 * scale, 4 * scale]} intensity={1.7} color="#fff6ec" />
      {/* rim (cool) */}
      <directionalLight position={[-5 * scale, 3 * scale, -5 * scale]} intensity={1.3} color="#a9c1ff" />
      {/* fill */}
      <directionalLight position={[-4 * scale, 1.2 * scale, 5 * scale]} intensity={0.35} color="#ffffff" />
      <Environment resolution={256} frames={1} environmentIntensity={0.9}>
        <color attach="background" args={["#030405"]} />
        {/* overhead softbox */}
        <Lightformer form="rect" intensity={2.6} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[9, 3.5, 1]} />
        {/* long strip softboxes left/right → clean highlight lines along bodywork */}
        <Lightformer form="rect" intensity={2.2} position={[-7, 1.6, 0]} rotation-y={Math.PI / 2} scale={[14, 0.9, 1]} />
        <Lightformer form="rect" intensity={2.2} position={[7, 1.6, 0]} rotation-y={-Math.PI / 2} scale={[14, 0.9, 1]} />
        {/* front fill */}
        <Lightformer form="rect" intensity={0.8} position={[0, 1.5, 9]} scale={[10, 2.5, 1]} />
        {/* warm brand-accent kicker from behind */}
        <Lightformer form="ring" intensity={1.4} color="#ff5a3c" position={[0, 2.5, -9]} scale={3.5} />
        {/* floor bounce */}
        <Lightformer form="rect" intensity={0.25} position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
      </Environment>
      <StudioFloor y={floorY} radius={scale * 7} />
      {shadows && (
        <ContactShadows
          key={shadowKey}
          position={[0, floorY + 0.002 * scale, 0]}
          opacity={0.7}
          scale={scale * 3.2}
          blur={2.6}
          far={scale * 1.4}
          resolution={512}
          frames={6}
          color="#000000"
        />
      )}
    </>
  );
}

function StudioFloor({ y, radius }: { y: number; radius: number }) {
  const tex = useDisposable(() => {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.55, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c);
    return t;
  }, []);
  return (
    <group position={[0, y, 0]}>
      <mesh rotation-x={-Math.PI / 2} renderOrder={-1}>
        <circleGeometry args={[radius, 64]} />
        <meshStandardMaterial color="#121419" roughness={0.55} metalness={0.2} alphaMap={tex} transparent depthWrite={false} />
      </mesh>
      {/* broadcast-style hairline ring */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]}>
        <ringGeometry args={[radius * 0.42, radius * 0.4215, 128]} />
        <meshBasicMaterial color="#343b47" transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

/** Flatter lighting for map-like circuit scenes. */
export function TrackLighting() {
  return (
    <>
      <color attach="background" args={[BG]} />
      <hemisphereLight args={["#cfd8ff", "#0b0c10", 0.9]} />
      <directionalLight position={[30, 60, 20]} intensity={1.4} />
      <directionalLight position={[-40, 20, -30]} intensity={0.4} color="#a9c1ff" />
    </>
  );
}
