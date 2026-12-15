"use client";

import { createContext, useContext } from "react";
import { createStore, useStore, type StoreApi } from "zustand";

export type V3 = [number, number, number];

export interface CameraPreset {
  id: "front" | "side" | "top" | "three-quarter" | "detail" | (string & {});
  label: string;
  position: V3;
  target: V3;
}

export interface HotspotData {
  id: string;
  index: number;
  label: string;
  description: string;
}

export interface StudioState {
  presets: CameraPreset[];
  activePreset: string | null;
  /** Requested camera move; `key` changes on every request so identical targets re-trigger. */
  view: { position: V3; target: V3; key: number; instant?: boolean } | null;
  autoRotate: boolean;
  hotspots: Record<string, HotspotData>;
  activeHotspot: string | null;
  ready: boolean;
  panelId: string;
  goToPreset: (id: string, instant?: boolean) => void;
  goToView: (position: V3, target: V3) => void;
  setAutoRotate: (v: boolean) => void;
  registerHotspot: (h: HotspotData) => void;
  unregisterHotspot: (id: string) => void;
  setActiveHotspot: (id: string | null) => void;
  setReady: (v: boolean) => void;
}

export function createStudioStore(presets: CameraPreset[], initialPreset: string | undefined, autoRotate: boolean, panelId: string): StoreApi<StudioState> {
  return createStore<StudioState>((set, get) => ({
    presets,
    activePreset: initialPreset ?? presets[0]?.id ?? null,
    view: null,
    autoRotate,
    hotspots: {},
    activeHotspot: null,
    ready: false,
    panelId,
    goToPreset: (id, instant) => {
      const p = get().presets.find((x) => x.id === id);
      if (!p) return;
      set({ activePreset: id, view: { position: p.position, target: p.target, key: Date.now() + Math.random(), instant } });
    },
    goToView: (position, target) => set({ activePreset: null, view: { position, target, key: Date.now() + Math.random() } }),
    setAutoRotate: (v) => set({ autoRotate: v }),
    registerHotspot: (h) => set((s) => ({ hotspots: { ...s.hotspots, [h.id]: h } })),
    unregisterHotspot: (id) =>
      set((s) => {
        const next = { ...s.hotspots };
        delete next[id];
        return { hotspots: next, activeHotspot: s.activeHotspot === id ? null : s.activeHotspot };
      }),
    setActiveHotspot: (id) => set({ activeHotspot: id }),
    setReady: (v) => set({ ready: v }),
  }));
}

export const StudioContext = createContext<StoreApi<StudioState> | null>(null);

export function useStudioApi(): StoreApi<StudioState> {
  const s = useContext(StudioContext);
  if (!s) throw new Error("Studio components must be rendered inside <StudioCanvas>");
  return s;
}

export function useStudio<T>(selector: (s: StudioState) => T): T {
  return useStore(useStudioApi(), selector);
}

// ───────── cross-canvas orbit sync (compare views) ─────────

export interface OrbitSyncState {
  groups: Record<string, { azimuth: number; polar: number; radius: number; source: string; key: number }>;
  publish: (group: string, source: string, azimuth: number, polar: number, radius: number) => void;
}

export const orbitSyncStore = createStore<OrbitSyncState>((set) => ({
  groups: {},
  publish: (group, source, azimuth, polar, radius) =>
    set((s) => ({ groups: { ...s.groups, [group]: { azimuth, polar, radius, source, key: (s.groups[group]?.key ?? 0) + 1 } } })),
}));
