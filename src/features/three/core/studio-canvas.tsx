"use client";

import { Suspense, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveEvents, OrbitControls, PerformanceMonitor, useProgress } from "@react-three/drei";
import * as THREE from "three";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useStore } from "zustand";
import { cn } from "@/lib/utils";
import { CameraRig } from "./camera-rig";
import { HotspotPanel } from "./hotspot";
import { StudioLighting, TrackLighting } from "./lighting";
import { LoadingOverlay, WebGLFallback } from "./overlays";
import { useInView, useIsCompact, usePageVisible, useReducedMotion, useWebGLAvailable } from "./hooks";
import { StudioContext, createStudioStore, useStudio, useStudioApi, type CameraPreset } from "./studio-store";

export interface StudioCanvasProps {
  children: ReactNode;
  presets: CameraPreset[];
  initialPreset?: string;
  ariaLabel: string;
  /** "studio" = dark photo studio with env reflections; "track" = flat map lighting */
  lighting?: "studio" | "track";
  /** approximate model size in world units (scales lights, floor, shadows) */
  scale?: number;
  floorY?: number;
  shadows?: boolean;
  /** changes re-bake the contact shadows */
  shadowKey?: string | number;
  minDistance?: number;
  maxDistance?: number;
  minPolarAngle?: number;
  maxPolarAngle?: number;
  enablePan?: boolean;
  autoRotate?: boolean;
  /** keep rendering every frame (animations / playback) */
  animating?: boolean;
  /** share orbit with other canvases in the same group */
  syncGroup?: string;
  fov?: number;
  /** DOM overlay slots */
  overlay?: ReactNode;
  toolbarExtra?: ReactNode;
  hidePresets?: boolean;
  className?: string;
  fallback?: ReactNode;
}

/**
 * Shared R3F canvas: ACES + sRGB, procedural studio env, contact shadows, adaptive DPR (PerformanceMonitor +
 * regress-on-interaction), damped OrbitControls with animated preset views, hotspot panel, loading overlay,
 * WebGL fallback, reduced-motion respect and offscreen pausing.
 */
export function StudioCanvas(props: StudioCanvasProps) {
  const { presets, initialPreset, autoRotate = true } = props;
  const reduced = useReducedMotion();
  const panelId = useId();
  const [store] = useState(() => createStudioStore(presets, initialPreset, autoRotate, `hotspot-panel-${panelId}`));

  // Reduced motion: never auto-rotate.
  useEffect(() => {
    if (reduced) store.getState().setAutoRotate(false);
  }, [reduced, store]);

  return (
    <StudioContext.Provider value={store}>
      <StudioFrame {...props} reduced={reduced} />
    </StudioContext.Provider>
  );
}

function StudioFrame({
  children,
  ariaLabel,
  lighting = "studio",
  scale = 1,
  floorY = 0,
  shadows = true,
  shadowKey,
  minDistance,
  maxDistance,
  minPolarAngle = 0.05,
  maxPolarAngle = Math.PI / 2 - 0.02,
  enablePan = false,
  animating = false,
  syncGroup,
  fov = 35,
  overlay,
  toolbarExtra,
  hidePresets,
  className,
  fallback,
  presets,
  reduced,
}: StudioCanvasProps & { reduced: boolean }) {
  const api = useStudioApi();
  const wrapper = useRef<HTMLDivElement>(null);
  const webgl = useWebGLAvailable();
  const inView = useInView(wrapper);
  const pageVisible = usePageVisible();
  const compact = useIsCompact();
  const autoRotate = useStudio((s) => s.autoRotate);
  const ready = useStudio((s) => s.ready);
  const { active: loadingAssets, progress } = useProgress();
  const instanceId = useId();
  const maxDpr = compact ? 1.5 : 2;
  const [perfFactor, setPerfFactor] = useState(1);

  const visible = inView && pageVisible;
  const frameloop = !visible ? "never" : animating || (autoRotate && !reduced) ? "always" : "demand";
  const initial = useMemo(() => presets.find((p) => p.id === api.getState().activePreset) ?? presets[0], [api, presets]);

  if (webgl === false) {
    return (
      <div className={cn("relative", className)} aria-label={ariaLabel}>
        {fallback ?? <WebGLFallback />}
        {overlay}
      </div>
    );
  }

  return (
    <div ref={wrapper} className={cn("relative isolate overflow-hidden bg-surface-0 select-none", className)} role="group" aria-label={ariaLabel}>
      {webgl && (
        <Canvas
          className="!absolute inset-0 touch-none"
          frameloop={frameloop}
          dpr={[1, Math.max(1, maxDpr * perfFactor)]}
          gl={{ antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false }}
          camera={{ position: initial?.position ?? [3, 2, 3], fov, near: 0.05 * scale, far: 400 * scale }}
          performance={{ min: 0.5, max: 1, debounce: 250 }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            gl.outputColorSpace = THREE.SRGBColorSpace;
          }}
        >
          <PerformanceMonitor
            onDecline={() => setPerfFactor((f) => Math.max(0.5, f - 0.25))}
            onIncline={() => setPerfFactor((f) => Math.min(1, f + 0.25))}
            onFallback={() => setPerfFactor(0.5)}
            flipflops={3}
          />
          <AdaptiveDprRegress />
          <AdaptiveEvents />
          <ResumeOnVisible visible={visible} />
          {lighting === "studio" ? <StudioLighting scale={scale} floorY={floorY} shadows={shadows && !compact} shadowKey={shadowKey} /> : <TrackLighting />}
          <Suspense fallback={null}>
            {children}
            <ReadySignal />
          </Suspense>
          <OrbitControls
            makeDefault
            enableDamping
            dampingFactor={0.08}
            enablePan={enablePan}
            minDistance={minDistance}
            maxDistance={maxDistance}
            minPolarAngle={minPolarAngle}
            maxPolarAngle={maxPolarAngle}
            autoRotate={autoRotate && !reduced && !syncGroup}
            autoRotateSpeed={0.55}
            rotateSpeed={0.7}
            zoomSpeed={0.8}
            regress
          />
          <CameraRig reducedMotion={reduced} syncGroup={syncGroup} instanceId={instanceId} />
        </Canvas>
      )}

      {overlay}

      <StudioToolbar reduced={reduced} hidePresets={hidePresets} extra={toolbarExtra} canAutoRotate={!syncGroup} />
      <HotspotPanel />
      <LoadingOverlay visible={!webgl || !ready || loadingAssets} progress={loadingAssets ? progress : null} />
    </div>
  );
}

/** Lowers DPR while the user interacts (OrbitControls `regress`), restores afterwards. */
function AdaptiveDprRegress() {
  const current = useThree((s) => s.performance.current);
  const setDpr = useThree((s) => s.setDpr);
  const initial = useThree((s) => s.viewport.initialDpr);
  useEffect(() => {
    setDpr(Math.max(1, initial * current));
  }, [current, initial, setDpr]);
  return null;
}

function ResumeOnVisible({ visible }: { visible: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (visible) invalidate();
  }, [visible, invalidate]);
  return null;
}

/** Marks the studio ready after the first rendered frame with content mounted. */
function ReadySignal() {
  const api = useStudioApi();
  const done = useRef(false);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
    return () => api.getState().setReady(false);
  }, [api, invalidate]);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => api.getState().setReady(true));
  });
  return null;
}

function StudioToolbar({ reduced, hidePresets, extra, canAutoRotate }: { reduced: boolean; hidePresets?: boolean; extra?: ReactNode; canAutoRotate: boolean }) {
  const api = useStudioApi();
  const presets = useStore(api, (s) => s.presets);
  const activePreset = useStore(api, (s) => s.activePreset);
  const autoRotate = useStore(api, (s) => s.autoRotate);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-3">
      <div
        role="toolbar"
        aria-label="View controls"
        className="pointer-events-auto flex max-w-full items-center gap-px overflow-x-auto rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm/90 backdrop-blur-md [scrollbar-width:none]"
      >
        {!hidePresets &&
          presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => api.getState().goToPreset(p.id)}
              aria-pressed={activePreset === p.id}
              className={cn(
                "h-9 shrink-0 px-3 font-mono text-[11px] uppercase tracking-wider transition-colors duration-150",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                activePreset === p.id ? "bg-surface-3 text-ink-1 shadow-[inset_0_-2px_0_var(--color-accent)]" : "text-ink-2 hover:bg-surface-2 hover:text-ink-1",
              )}
            >
              {p.label}
            </button>
          ))}
        {!hidePresets && (
          <button
            type="button"
            onClick={() => api.getState().goToPreset(api.getState().presets[0]?.id ?? "")}
            className="grid h-9 w-9 shrink-0 place-items-center text-ink-2 hover:bg-surface-2 hover:text-ink-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            aria-label="Reset view"
            title="Reset view"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
        {!reduced && canAutoRotate && (
          <button
            type="button"
            onClick={() => api.getState().setAutoRotate(!autoRotate)}
            aria-pressed={autoRotate}
            className="grid h-9 w-9 shrink-0 place-items-center text-ink-2 hover:bg-surface-2 hover:text-ink-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            aria-label={autoRotate ? "Stop auto-rotate" : "Start auto-rotate"}
            title={autoRotate ? "Stop auto-rotate" : "Auto-rotate"}
          >
            {autoRotate ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
          </button>
        )}
        {extra}
      </div>
    </div>
  );
}
