"use client";

import { useMemo, useState } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { cn } from "@/lib/utils";
import { StudioCanvas } from "../core/studio-canvas";
import { useIsCompact } from "../core/hooks";
import { normaliseHex } from "../lib/livery";
import { pointAtFraction, type CircuitLayout } from "../lib/circuit-layout";
import { SECTOR_COLOURS, TRACK_PRESETS, Track, TrackGround, layoutToWorld } from "./track";

export interface CircuitCarMarker {
  code: string;
  color: string;
  /** 0..1 lap fraction */
  progress: number;
}

export interface CircuitSceneProps {
  layout: CircuitLayout;
  cars?: CircuitCarMarker[];
  /** initial state of the sector colouring toggle */
  showSectors?: boolean;
  className?: string;
}

function CarMarkers({ layout, cars }: { layout: CircuitLayout; cars: CircuitCarMarker[] }) {
  const placed = useMemo(
    () =>
      cars.map((c) => {
        const p = layoutToWorld(pointAtFraction(layout.points, c.progress));
        return { ...c, color: normaliseHex(c.color, "#a3abb8"), p: [p.x, p.y, p.z] as [number, number, number] };
      }),
    [cars, layout.points],
  );
  return (
    <>
      {placed.map((c) => (
        <group key={c.code} position={c.p}>
          <mesh position={[0, 0.7, 0]}>
            <sphereGeometry args={[0.7, 20, 14]} />
            <meshStandardMaterial color={c.color} emissive={c.color} emissiveIntensity={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.9, 1.15, 28]} />
            <meshBasicMaterial color={c.color} transparent opacity={0.6} side={THREE.DoubleSide} />
          </mesh>
          <Html position={[0, 2.2, 0]} center zIndexRange={[25, 15]} style={{ pointerEvents: "none" }}>
            <span className="block border-l-2 bg-surface-0/90 px-1 font-mono text-[10px] font-semibold text-ink-1" style={{ borderColor: c.color }}>
              {c.code}
            </span>
          </Html>
        </group>
      ))}
    </>
  );
}

export function TrackLegend({ layout, showSectors }: { layout: CircuitLayout; showSectors: boolean }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-ink-2">
      {showSectors &&
        layout.sectors.length > 0 &&
        ([1, 2, 3] as const).map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span className="h-1.5 w-3" style={{ backgroundColor: SECTOR_COLOURS[s] }} aria-hidden />
            S{s}
          </li>
        ))}
      {layout.drsZones.length > 0 && (
        <li className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 bg-ok" aria-hidden />
          DRS zone
        </li>
      )}
      <li className="flex items-center gap-1.5">
        <span className="h-1.5 w-3 bg-[repeating-linear-gradient(90deg,#fff_0_3px,#000_3px_6px)]" aria-hidden />
        Start / finish
      </li>
    </ul>
  );
}

const toggleCls = (on: boolean) =>
  cn(
    "h-9 shrink-0 px-3 font-mono text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
    on ? "bg-surface-3 text-ink-1" : "text-ink-3 hover:bg-surface-2 hover:text-ink-1",
  );

export function CircuitScene({ layout, cars, showSectors: initialSectors = true, className }: CircuitSceneProps) {
  const [showSectors, setShowSectors] = useState(initialSectors);
  const [showCorners, setShowCorners] = useState(true);
  const compact = useIsCompact();

  return (
    <StudioCanvas
      ariaLabel={`3D layout of ${layout.name}`}
      presets={TRACK_PRESETS}
      initialPreset="three-quarter"
      lighting="track"
      scale={50}
      shadows={false}
      autoRotate={false}
      enablePan
      minDistance={18}
      maxDistance={280}
      maxPolarAngle={Math.PI / 2 - 0.08}
      className={cn("aspect-[4/3] w-full border border-line md:aspect-[16/9]", className)}
      toolbarExtra={
        <>
          <span className="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden />
          {layout.sectors.length > 0 && (
            <button type="button" className={toggleCls(showSectors)} aria-pressed={showSectors} onClick={() => setShowSectors((v) => !v)}>
              Sectors
            </button>
          )}
          {layout.corners.length > 0 && (
            <button type="button" className={toggleCls(showCorners)} aria-pressed={showCorners} onClick={() => setShowCorners((v) => !v)}>
              Turns
            </button>
          )}
        </>
      }
      overlay={
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 bg-gradient-to-b from-surface-0/90 to-transparent p-3 pb-8 md:p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-lg font-bold uppercase italic text-ink-1 md:text-xl">{layout.name}</p>
            <p className="border border-warn/40 bg-surface-0/70 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-warn">
              {layout.authenticity === "OFFICIAL" ? "Official layout" : "Representative layout"} · {layout.source}
            </p>
          </div>
          <TrackLegend layout={layout} showSectors={showSectors} />
          {layout.corners.length > 0 && showCorners && (
            <p className="font-mono text-[10px] text-ink-3">Turn markers are derived from track curvature and may differ from official numbering.</p>
          )}
        </div>
      }
    >
      <TrackGround />
      <Track layout={layout} showSectors={showSectors} showCorners={showCorners} detail={compact ? "low" : "high"} />
      {cars && cars.length > 0 && <CarMarkers layout={layout} cars={cars} />}
    </StudioCanvas>
  );
}

export default CircuitScene;
