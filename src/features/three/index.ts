"use client";

/**
 * Public, client-safe API of the 3D feature. Every component is lazy-loaded with next/dynamic (ssr:false),
 * so three.js never blocks the initial HTML. Import from server or client components alike.
 * Server helpers live in "@/features/three/server".
 */
import dynamic from "next/dynamic";
import { createElement } from "react";
import { StudioSkeleton } from "./core/overlays";

const skeleton = (label: string, className = "") => {
  function Loading() {
    return createElement(StudioSkeleton, { label, className });
  }
  return Loading;
};

export const HelmetShowcase = dynamic(() => import("./components/helmet-showcase").then((m) => m.HelmetShowcase), {
  ssr: false,
  loading: skeleton("Loading helmet studio", "aspect-[4/3]"),
});

export const CarShowcase = dynamic(() => import("./components/car-showcase").then((m) => m.CarShowcase), {
  ssr: false,
  loading: skeleton("Loading car studio", "aspect-[4/3] md:aspect-[16/9]"),
});

export const CircuitScene = dynamic(() => import("./scenes/circuit-scene").then((m) => m.CircuitScene), {
  ssr: false,
  loading: skeleton("Loading circuit", "aspect-[4/3] md:aspect-[16/9]"),
});

export const TelemetryReplay = dynamic(() => import("./scenes/telemetry-replay").then((m) => m.TelemetryReplay), {
  ssr: false,
  loading: skeleton("Loading telemetry replay", "aspect-[4/3] md:aspect-[16/9]"),
});

export type { HelmetShowcaseProps } from "./components/helmet-showcase";
export type { CarShowcaseProps } from "./components/car-showcase";
export type { DriverSeasonStats } from "./components/driver-overlay";
export type { CircuitSceneProps, CircuitCarMarker } from "./scenes/circuit-scene";
export type { TelemetryReplayProps } from "./scenes/telemetry-replay";
export type { HelmetSpec, CarSpec, Authenticity } from "./lib/livery";
export type { CircuitLayout } from "./lib/circuit-layout";
