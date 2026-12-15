"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { orbitSyncStore, useStudioApi } from "./studio-store";

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

interface Tween {
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  start: number;
  duration: number;
}

/**
 * Animates the camera between preset views (spherical-ish path via lerp + ease), cancels on user input,
 * and optionally keeps several canvases' orbits in sync (`syncGroup`).
 */
export function CameraRig({ reducedMotion, syncGroup, instanceId }: { reducedMotion: boolean; syncGroup?: string; instanceId: string }) {
  const api = useStudioApi();
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const invalidate = useThree((s) => s.invalidate);
  const tween = useRef<Tween | null>(null);
  const applyingRemote = useRef(false);

  // Initial placement (instant).
  useEffect(() => {
    if (!controls) return;
    const { presets, activePreset } = api.getState();
    const p = presets.find((x) => x.id === activePreset) ?? presets[0];
    if (p) {
      camera.position.set(...p.position);
      controls.target.set(...p.target);
      controls.update();
      invalidate();
    }
  }, [api, camera, controls, invalidate]);

  // Preset / view requests.
  useEffect(() => {
    if (!controls) return;
    return api.subscribe((s, prev) => {
      if (!s.view || s.view === prev.view) return;
      const toPos = new THREE.Vector3(...s.view.position);
      const toTarget = new THREE.Vector3(...s.view.target);
      if (reducedMotion || s.view.instant) {
        tween.current = null;
        camera.position.copy(toPos);
        controls.target.copy(toTarget);
        controls.update();
        invalidate();
        return;
      }
      tween.current = {
        fromPos: camera.position.clone(),
        toPos,
        fromTarget: controls.target.clone(),
        toTarget,
        start: performance.now(),
        duration: 950,
      };
      invalidate();
    });
  }, [api, camera, controls, invalidate, reducedMotion]);

  // Cancel tween + auto-rotate on user interaction.
  useEffect(() => {
    if (!controls) return;
    const onStart = () => {
      tween.current = null;
      if (api.getState().autoRotate) api.getState().setAutoRotate(false);
      if (api.getState().activePreset) api.setState({ activePreset: null });
    };
    controls.addEventListener("start", onStart);
    return () => controls.removeEventListener("start", onStart);
  }, [api, controls]);

  // Orbit sync: publish local changes, apply remote ones.
  useEffect(() => {
    if (!controls || !syncGroup) return;
    const sph = new THREE.Spherical();
    const offset = new THREE.Vector3();
    const onChange = () => {
      if (applyingRemote.current) return;
      offset.copy(camera.position).sub(controls.target);
      sph.setFromVector3(offset);
      orbitSyncStore.getState().publish(syncGroup, instanceId, sph.theta, sph.phi, sph.radius);
    };
    controls.addEventListener("change", onChange);
    const unsub = orbitSyncStore.subscribe((s, prev) => {
      const g = s.groups[syncGroup];
      if (!g || g === prev.groups[syncGroup] || g.source === instanceId) return;
      applyingRemote.current = true;
      tween.current = null;
      sph.set(g.radius, g.polar, g.azimuth);
      offset.setFromSpherical(sph);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      applyingRemote.current = false;
      invalidate();
    });
    return () => {
      controls.removeEventListener("change", onChange);
      unsub();
    };
  }, [camera, controls, syncGroup, instanceId, invalidate]);

  useFrame(() => {
    const tw = tween.current;
    if (!tw || !controls) return;
    const k = Math.min(1, (performance.now() - tw.start) / tw.duration);
    const e = easeInOutCubic(k);
    // Interpolate around the target to avoid cutting through the model: lerp direction + radius separately.
    const target = new THREE.Vector3().lerpVectors(tw.fromTarget, tw.toTarget, e);
    const fromOff = tw.fromPos.clone().sub(tw.fromTarget);
    const toOff = tw.toPos.clone().sub(tw.toTarget);
    const r = THREE.MathUtils.lerp(fromOff.length(), toOff.length(), e);
    const dir = fromOff.normalize().lerp(toOff.normalize(), e);
    if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
    dir.normalize().multiplyScalar(r);
    controls.target.copy(target);
    camera.position.copy(target).add(dir);
    controls.update();
    if (k >= 1) tween.current = null;
    invalidate();
  });

  return null;
}
