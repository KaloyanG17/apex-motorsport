"use client";

import { Component, useMemo, type ReactNode } from "react";
import { Center, useGLTF } from "@react-three/drei";
import * as THREE from "three";

/**
 * Draco decoding is only enabled when a LOCAL decoder path is configured (copy
 * node_modules/three/examples/jsm/libs/draco/ to /public/draco/ and set NEXT_PUBLIC_DRACO_PATH=/draco/).
 * We never fall back to a CDN decoder. Meshopt uses the decoder bundled in three-stdlib (local).
 */
const DRACO_PATH = process.env.NEXT_PUBLIC_DRACO_PATH || false;

/** Loads an OFFICIAL licensed GLB, centred and scaled to `size` (largest dimension). */
export function OfficialModel({ url, size = 1, position }: { url: string; size?: number; position?: [number, number, number] }) {
  const gltf = useGLTF(url, DRACO_PATH, true);
  const scene = useMemo(() => {
    const s = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(s);
    const dim = box.getSize(new THREE.Vector3());
    const max = Math.max(dim.x, dim.y, dim.z) || 1;
    s.scale.setScalar(size / max);
    return s;
  }, [gltf.scene, size]);
  return (
    <group position={position}>
      <Center bottom>
        <primitive object={scene} />
      </Center>
    </group>
  );
}

/** Falls back to the procedural model if the GLB fails to load. */
export class ModelErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode; onError?: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
