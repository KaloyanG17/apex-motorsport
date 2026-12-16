"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Html, Line } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { createStore, useStore, type StoreApi } from "zustand";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { TelemetryLap } from "@/contracts/live";
import { cn, formatLapTime } from "@/lib/utils";
import { StudioCanvas } from "../core/studio-canvas";
import { useIsCompact, useReducedMotion } from "../core/hooks";
import { normaliseHex } from "../lib/livery";
import { computeTrackTransform, applyTrackTransform, pointAtFraction, type CircuitLayout } from "../lib/circuit-layout";
import {
  channelAvailable,
  interpolateSample,
  prepareTelemetry,
  seriesFor,
  timeAtDistance,
  type PreparedTelemetry,
  type SeriesKey,
} from "../lib/telemetry";
import { TRACK_PRESETS, Track, TrackGround, layoutToWorld } from "./track";

export interface TelemetryReplayProps {
  /** circuit layout; when omitted, the lap's own position trace is used as the track */
  layout?: CircuitLayout | null;
  lap: TelemetryLap;
  /** team colour for the marker / racing line */
  color?: string;
  /** e.g. "VER · Lap 12" */
  driverLabel?: string;
  className?: string;
}

interface Playback {
  t: number;
  playing: boolean;
  rate: number;
  set: (p: Partial<Omit<Playback, "set">>) => void;
}

const RATES = [0.25, 0.5, 1, 2, 4];

function usePlaybackLoop(store: StoreApi<Playback>, duration: number) {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const s = store.getState();
      const dt = now - last;
      last = now;
      if (s.playing) {
        let t = s.t + dt * s.rate;
        if (t >= duration) t = 0; // loop
        s.set({ t });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [store, duration]);
}

/** Maps a telemetry sample/time to world space (positions if present, else progress along layout). */
function usePositionMapper(prep: PreparedTelemetry, layout: CircuitLayout | null | undefined) {
  return useMemo(() => {
    if (prep.hasPositions) {
      const tf = computeTrackTransform(prep.samples.map((s) => [s.x, s.y, s.z] as const));
      return (x: number, y: number, z: number, _progress: number, out: THREE.Vector3) => layoutToWorld(applyTrackTransform([x, y, z], tf), out);
    }
    if (layout) {
      return (_x: number, _y: number, _z: number, progress: number, out: THREE.Vector3) => layoutToWorld(pointAtFraction(layout.points, progress), out);
    }
    return null;
  }, [prep, layout]);
}

function Marker({ prep, store, map, color, label }: { prep: PreparedTelemetry; store: StoreApi<Playback>; map: NonNullable<ReturnType<typeof usePositionMapper>>; color: string; label: string }) {
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => store.subscribe(() => invalidate()), [store, invalidate]);
  useFrame(() => {
    const s = interpolateSample(prep, store.getState().t);
    if (!s || !group.current) return;
    map(s.x, s.y, s.z, s.progress, v);
    group.current.position.copy(v);
  });
  return (
    <group ref={group}>
      <mesh position={[0, 0.8, 0]}>
        <sphereGeometry args={[0.8, 24, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} roughness={0.3} />
      </mesh>
      <mesh position={[0, 3, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 4, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.6} />
      </mesh>
      <Html position={[0, 5.4, 0]} center zIndexRange={[25, 15]} style={{ pointerEvents: "none" }}>
        <span className="block border-l-2 bg-surface-0/90 px-1.5 font-mono text-[10px] font-semibold text-ink-1" style={{ borderColor: color }}>
          {label}
        </span>
      </Html>
    </group>
  );
}

function RacingLine({ prep, map }: { prep: PreparedTelemetry; map: NonNullable<ReturnType<typeof usePositionMapper>> }) {
  const { points, colors } = useMemo(() => {
    const step = Math.max(1, Math.floor(prep.samples.length / 900));
    const pts: [number, number, number][] = [];
    const cols: [number, number, number][] = [];
    const speeds = prep.samples.map((s) => s.speedKph).filter((x): x is number => x != null);
    const lo = speeds.length ? Math.min(...speeds) : 0;
    const hi = speeds.length ? Math.max(...speeds) : 1;
    const slow = new THREE.Color("#ff3b1f");
    const fast = new THREE.Color("#2fb5ff");
    const v = new THREE.Vector3();
    for (let i = 0; i < prep.samples.length; i += step) {
      const s = prep.samples[i];
      const progress = prep.totalDistance > 0 ? prep.distance[i] / prep.totalDistance : 0;
      map(s.x, s.y, s.z, progress, v);
      pts.push([v.x, v.y + 0.12, v.z]);
      const k = s.speedKph != null && hi > lo ? (s.speedKph - lo) / (hi - lo) : 0.5;
      const c = slow.clone().lerp(fast, k);
      cols.push([c.r, c.g, c.b]);
    }
    return { points: pts, colors: cols };
  }, [prep, map]);
  if (points.length < 2) return null;
  return <Line points={points} vertexColors={colors} lineWidth={3} />;
}

// ───────── HUD + charts (DOM) ─────────

function Bar({ label, value, colorClass }: { label: string; value: number | null; colorClass: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 font-mono text-[10px] uppercase tracking-wider text-ink-3">{label}</span>
      <div className="relative h-2 flex-1 bg-surface-3" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? undefined}>
        {value != null && <div className={cn("absolute inset-y-0 left-0", colorClass)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />}
      </div>
      <span className="w-9 text-right font-mono text-[11px] tabular text-ink-2">{value != null ? Math.round(value) : "—"}</span>
    </div>
  );
}

function Hud({ prep, store }: { prep: PreparedTelemetry; store: StoreApi<Playback> }) {
  const t = useStore(store, (s) => s.t);
  const s = interpolateSample(prep, t);
  return (
    <div className="grid gap-3 rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm p-4 sm:grid-cols-[auto_1fr]">
      <div className="flex items-end gap-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-ink-3">Speed</p>
          <p className="font-mono text-4xl font-semibold leading-none text-ink-1 tabular">
            {s?.speedKph != null ? Math.round(s.speedKph) : "—"}
            <span className="ml-1 text-xs text-ink-3">km/h</span>
          </p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-ink-3">Gear</p>
          <p className="font-mono text-4xl font-semibold leading-none text-accent tabular">{s?.gear != null ? (s.gear === 0 ? "N" : s.gear) : "—"}</p>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Bar label="Throttle" value={s?.throttle ?? null} colorClass="bg-ok" />
        <Bar label="Brake" value={s?.brake ?? null} colorClass="bg-live" />
        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-ink-2 tabular">
          <span>
            <span className="text-ink-3">RPM </span>
            {s?.rpm != null ? Math.round(s.rpm).toLocaleString("en-GB") : "—"}
          </span>
          <span>
            <span className="text-ink-3">Lap </span>
            {formatLapTime(s?.t ?? 0)} <span className="text-ink-3">/ {formatLapTime(prep.durationMs)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

const CHART_W = 600;

function Chart({ prep, store, k, label, max, color, height = 70 }: { prep: PreparedTelemetry; store: StoreApi<Playback>; k: SeriesKey; label: string; max?: number; color: string; height?: number }) {
  const t = useStore(store, (s) => s.t);
  const series = useMemo(() => seriesFor(prep, k, 500), [prep, k]);
  const top = useMemo(() => max ?? Math.max(1, ...series.map((p) => p[1])), [series, max]);
  const total = prep.totalDistance || 1;
  const path = useMemo(
    () =>
      series
        .map(([d, v], i) => `${i ? "L" : "M"}${((d / total) * CHART_W).toFixed(1)},${(height - 4 - (v / top) * (height - 8)).toFixed(1)}`)
        .join(""),
    [series, total, top, height],
  );
  const cur = interpolateSample(prep, t);
  const x = ((cur?.distance ?? 0) / total) * CHART_W;
  const seek = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    store.getState().set({ t: timeAtDistance(prep, f * total) });
  };
  if (series.length < 2) return null;
  return (
    <figure className="border-b border-line py-2 last:border-b-0">
      <figcaption className="mb-1 flex justify-between font-mono text-[10px] uppercase tracking-wider text-ink-3">
        <span>{label}</span>
        <span>vs {prep.distanceSource === "speed" ? "distance (m, integrated from speed)" : "distance"}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${CHART_W} ${height}`}
        preserveAspectRatio="none"
        className="block h-[70px] w-full cursor-crosshair touch-none"
        role="img"
        aria-label={`${label} trace over the lap`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          seek(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons) seek(e);
        }}
      >
        <line x1="0" x2={CHART_W} y1={height - 4} y2={height - 4} stroke="var(--color-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <line x1={x} x2={x} y1="0" y2={height} stroke="var(--color-ink-1)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
    </figure>
  );
}

function Controls({ prep, store }: { prep: PreparedTelemetry; store: StoreApi<Playback> }) {
  const t = useStore(store, (s) => s.t);
  const playing = useStore(store, (s) => s.playing);
  const rate = useStore(store, (s) => s.rate);
  const set = useStore(store, (s) => s.set);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm p-2">
      <button
        type="button"
        onClick={() => set({ playing: !playing })}
        className="grid h-9 w-9 place-items-center bg-accent text-accent-ink hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        aria-label={playing ? "Pause replay" : "Play replay"}
      >
        {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
      </button>
      <button
        type="button"
        onClick={() => set({ t: 0 })}
        className="grid h-9 w-9 place-items-center border border-line text-ink-2 hover:bg-surface-2 hover:text-ink-1 focus-visible:outline-2 focus-visible:outline-accent"
        aria-label="Restart lap"
      >
        <RotateCcw className="h-4 w-4" aria-hidden />
      </button>
      <input
        type="range"
        min={0}
        max={Math.max(1, Math.round(prep.durationMs))}
        step={10}
        value={Math.round(t)}
        onChange={(e) => set({ t: Number(e.target.value) })}
        aria-label="Scrub lap time"
        aria-valuetext={formatLapTime(t)}
        className="h-9 min-w-40 flex-1 accent-[var(--color-accent)]"
      />
      <div role="group" aria-label="Playback speed" className="flex gap-px border border-line">
        {RATES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => set({ rate: r })}
            aria-pressed={rate === r}
            className={cn(
              "h-8 px-2 font-mono text-[11px] tabular focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
              rate === r ? "bg-surface-3 text-ink-1" : "text-ink-3 hover:text-ink-1",
            )}
          >
            {r}×
          </button>
        ))}
      </div>
    </div>
  );
}

export function TelemetryReplay({ layout, lap, color = "#ff3b1f", driverLabel, className }: TelemetryReplayProps) {
  const prep = useMemo(() => prepareTelemetry(lap), [lap]);
  const reduced = useReducedMotion();
  const compact = useIsCompact();
  const [store] = useState(() =>
    createStore<Playback>((set) => ({ t: 0, playing: false, rate: 1, set: (p) => set(p) })),
  );
  const playing = useStore(store, (s) => s.playing);
  const map = usePositionMapper(prep, layout);
  const col = normaliseHex(color, "#ff3b1f");
  usePlaybackLoop(store, prep.durationMs);

  // Autoplay once (unless reduced motion).
  useEffect(() => {
    if (!reduced && prep.samples.length > 1) store.getState().set({ playing: true });
  }, [reduced, prep, store]);

  const traceLayout = useMemo<CircuitLayout | null>(() => {
    if (layout) return layout;
    if (!prep.hasPositions) return null;
    const step = Math.max(1, Math.floor(prep.samples.length / 600));
    const raw = prep.samples.filter((_, i) => i % step === 0).map((s) => [s.x, s.y, s.z] as const);
    const tf = computeTrackTransform(raw);
    return {
      circuitSlug: `trace-${lap.sessionKey}-${lap.driverNumber}-${lap.lap}`,
      name: "Lap trace",
      points: raw.map((p) => applyTrackTransform(p, tf)),
      sectors: [],
      corners: [],
      drsZones: [],
      source: "telemetry positions",
      authenticity: "REPRESENTATIVE",
    };
  }, [layout, prep, lap.sessionKey, lap.driverNumber, lap.lap]);

  if (prep.samples.length < 2) {
    return (
      <div className={cn("border border-dashed border-line px-6 py-10", className)}>
        <p className="font-display text-lg font-semibold uppercase text-ink-1">No telemetry samples</p>
        <p className="mt-1 text-sm text-ink-2">The provider returned no usable samples for this lap.</p>
      </div>
    );
  }

  const label = driverLabel ?? `#${lap.driverNumber} · Lap ${lap.lap}`;
  const charts: { k: SeriesKey; label: string; max?: number; color: string }[] = [
    { k: "speedKph" as const, label: "Speed (km/h)", color: col },
    { k: "throttle" as const, label: "Throttle (%)", max: 100, color: "var(--color-ok)" },
    { k: "brake" as const, label: "Brake", max: 100, color: "var(--color-live)" },
  ].filter((c) => channelAvailable(prep, c.k));

  return (
    <div className={cn("grid gap-3", className)}>
      {map && traceLayout ? (
        <StudioCanvas
          ariaLabel={`Telemetry replay: ${label}`}
          presets={TRACK_PRESETS}
          initialPreset="three-quarter"
          lighting="track"
          scale={50}
          shadows={false}
          autoRotate={false}
          animating={playing}
          enablePan
          minDistance={18}
          maxDistance={280}
          maxPolarAngle={Math.PI / 2 - 0.08}
          className="aspect-[4/3] w-full border border-line md:aspect-[16/9]"
          overlay={
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-baseline justify-between gap-2 bg-gradient-to-b from-surface-0/90 to-transparent p-3 pb-8">
              <p className="font-display text-lg font-bold uppercase text-ink-1">
                <span className="mr-2 inline-block h-3 w-1 align-middle" style={{ backgroundColor: col }} aria-hidden />
                {label}
              </p>
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-3">
                {layout ? `Track: ${layout.source}` : "Track drawn from this lap's position samples"} · line colour = speed
              </p>
            </div>
          }
        >
          <TrackGround />
          <Track layout={traceLayout} showSectors showCorners={!compact} detail={compact ? "low" : "high"} />
          <RacingLine prep={prep} map={map} />
          <Marker prep={prep} store={store} map={map} color={col} label={label} />
        </StudioCanvas>
      ) : (
        <p className="rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm p-4 text-sm text-ink-2">
          This lap has no position samples and no circuit layout is available, so only the telemetry traces are shown.
        </p>
      )}
      <Controls prep={prep} store={store} />
      <Hud prep={prep} store={store} />
      {charts.length > 0 && (
        <div className="rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm px-4 py-1">
          {charts.map((c) => (
            <Chart key={c.k} prep={prep} store={store} k={c.k} label={c.label} max={c.max} color={c.color} />
          ))}
        </div>
      )}
    </div>
  );
}

export default TelemetryReplay;
