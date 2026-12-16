"use client";

import { useEffect, useId, useRef } from "react";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStudio, useStudioApi, type V3 } from "./studio-store";

export interface HotspotProps {
  /** stable id (defaults to a generated one) */
  id?: string;
  /** 1-based number shown in the marker */
  index: number;
  position: V3;
  label: string;
  description: string;
  /** outward surface normal (local space) — marker fades when facing away from the camera */
  normal?: V3;
  /** optional camera view to fly to when opened */
  focus?: { position: V3; target: V3 };
}

const tmpWorld = new THREE.Vector3();
const tmpNormal = new THREE.Vector3();
const tmpToCam = new THREE.Vector3();

/** Accessible 3D-anchored hotspot: a focusable button that opens the shared <HotspotPanel>. */
export function Hotspot({ id: idProp, index, position, label, description, normal, focus }: HotspotProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const api = useStudioApi();
  const active = useStudio((s) => s.activeHotspot === id);
  const panelId = useStudio((s) => s.panelId);
  const group = useRef<THREE.Group>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    api.getState().registerHotspot({ id, index, label, description });
    return () => api.getState().unregisterHotspot(id);
  }, [api, id, index, label, description]);

  useFrame(({ camera }) => {
    if (!normal || !group.current || !btn.current) return;
    group.current.getWorldPosition(tmpWorld);
    tmpNormal.set(...normal).transformDirection(group.current.matrixWorld);
    tmpToCam.copy(camera.position).sub(tmpWorld).normalize();
    const facing = tmpNormal.dot(tmpToCam);
    const hidden = facing < -0.15;
    btn.current.style.opacity = hidden ? "0.18" : "1";
    btn.current.style.transform = hidden ? "scale(0.8)" : "scale(1)";
  });

  return (
    <group ref={group} position={position}>
      <Html center zIndexRange={[30, 10]} style={{ pointerEvents: "auto" }}>
        <button
          ref={btn}
          type="button"
          aria-label={`${label} — details`}
          aria-expanded={active}
          aria-controls={panelId}
          onClick={() => {
            const s = api.getState();
            const next = s.activeHotspot === id ? null : id;
            s.setActiveHotspot(next);
            if (next && focus) s.goToView(focus.position, focus.target);
          }}
          className={cn(
            "group relative grid h-7 w-7 place-items-center rounded-full border font-mono text-[11px] font-semibold tabular",
            "transition-[opacity,transform,background-color,border-color] duration-200 ease-apex",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            active
              ? "border-accent bg-accent text-accent-ink"
              : "border-white/40 bg-surface-0/70 text-ink-1 backdrop-blur-sm hover:border-accent hover:bg-surface-2",
          )}
        >
          <span aria-hidden className={cn("absolute inset-0 rounded-full", !active && "motion-safe:animate-ping bg-white/10")} />
          <span className="relative">{index}</span>
          <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm/95 px-2 py-0.5 font-sans text-[11px] text-ink-1 group-hover:block group-focus-visible:block">
            {label}
          </span>
        </button>
      </Html>
    </group>
  );
}

/** DOM panel describing the active hotspot. Rendered by <StudioCanvas>. */
export function HotspotPanel() {
  const api = useStudioApi();
  const active = useStudio((s) => (s.activeHotspot ? s.hotspots[s.activeHotspot] : null));
  const panelId = useStudio((s) => s.panelId);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") api.getState().setActiveHotspot(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, api]);

  return (
    <div
      id={panelId}
      role="region"
      aria-live="polite"
      aria-label="Component details"
      className={cn(
        "pointer-events-auto absolute right-3 bottom-16 z-20 w-[min(22rem,calc(100%-1.5rem))] rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm/95 backdrop-blur-md",
        "transition-[opacity,transform] duration-300 ease-apex",
        active ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
      )}
    >
      {active && (
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-3">Component {String(active.index).padStart(2, "0")}</p>
              <h3 className="mt-1 font-display text-lg font-bold uppercase leading-tight text-ink-1">{active.label}</h3>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => api.getState().setActiveHotspot(null)}
              className="grid h-7 w-7 shrink-0 place-items-center text-ink-2 hover:bg-surface-3 hover:text-ink-1 focus-visible:outline-2 focus-visible:outline-accent"
              aria-label="Close details"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="mt-2 h-px w-10 bg-accent" aria-hidden />
          <p className="mt-3 text-sm leading-relaxed text-ink-2">{active.description}</p>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-ink-3">General engineering note — not specific to any team or driver</p>
        </div>
      )}
    </div>
  );
}

/** Keyboard/screen-reader friendly list of all hotspots (mirrors the 3D markers). */
export function HotspotIndex({ className }: { className?: string }) {
  const api = useStudioApi();
  const hotspots = useStudio((s) => s.hotspots);
  const activeId = useStudio((s) => s.activeHotspot);
  const list = Object.values(hotspots).sort((a, b) => a.index - b.index);
  if (list.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1", className)} aria-label="Components">
      {list.map((h) => (
        <li key={h.id}>
          <button
            type="button"
            onClick={() => api.getState().setActiveHotspot(activeId === h.id ? null : h.id)}
            aria-pressed={activeId === h.id}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 border px-2 text-[11px] transition-colors",
              activeId === h.id ? "border-accent bg-accent/10 text-ink-1" : "border-line bg-surface-1 text-ink-2 hover:border-line-strong hover:text-ink-1",
            )}
          >
            <span className="font-mono tabular text-ink-3">{h.index}</span>
            {h.label}
          </button>
        </li>
      ))}
    </ul>
  );
}
