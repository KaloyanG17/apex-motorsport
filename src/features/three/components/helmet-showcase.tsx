"use client";

import { Suspense, useState } from "react";
import type { DriverSummary } from "@/contracts/motorsport";
import { cn } from "@/lib/utils";
import { StudioCanvas } from "../core/studio-canvas";
import { useIsCompact } from "../core/hooks";
import { AuthenticityLabel } from "../core/overlays";
import { ModelErrorBoundary, OfficialModel } from "../core/official-model";
import { isOfficialAsset, type HelmetSpec } from "../lib/livery";
import { HELMET_PRESETS, HelmetModel } from "../models/helmet";
import { DriverOverlay, type DriverSeasonStats } from "./driver-overlay";

export interface HelmetShowcaseProps {
  driver: DriverSummary;
  spec: HelmetSpec;
  /** optional season stats for the name plate (never fabricated — omit when unknown) */
  stats?: DriverSeasonStats | null;
  /** keep orbit in sync with other showcases in the same group (compare view) */
  syncGroup?: string;
  /** hide hotspots + driver plate for small tiles */
  minimal?: boolean;
  className?: string;
}

export function HelmetShowcase({ driver, spec, stats, syncGroup, minimal, className }: HelmetShowcaseProps) {
  const compact = useIsCompact();
  const [glbFailed, setGlbFailed] = useState(false);
  const official = isOfficialAsset(spec) && !glbFailed;
  const procedural = <HelmetModel spec={spec} detail={compact ? "low" : "high"} showHotspots={!minimal} />;

  return (
    <div className={cn("grid gap-2", className)}>
      <StudioCanvas
        ariaLabel={`Interactive 3D helmet for ${driver.firstName} ${driver.lastName}`}
        presets={HELMET_PRESETS}
        initialPreset="three-quarter"
        scale={2}
        floorY={0}
        minDistance={2.2}
        maxDistance={9}
        maxPolarAngle={Math.PI / 2 + 0.05}
        syncGroup={syncGroup}
        autoRotate={!syncGroup}
        shadowKey={`${spec.base}-${spec.accent}`}
        className="aspect-[4/3] w-full border border-line"
        overlay={
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-3 md:p-4">
            {!minimal ? <DriverOverlay driver={driver} stats={stats} /> : <span />}
            <AuthenticityLabel official={official} credit={spec.credit} />
          </div>
        }
      >
        {official && spec.modelUrl ? (
          <ModelErrorBoundary fallback={procedural} onError={() => setGlbFailed(true)}>
            <Suspense fallback={null}>
              <OfficialModel url={spec.modelUrl} size={1.8} />
            </Suspense>
          </ModelErrorBoundary>
        ) : (
          procedural
        )}
      </StudioCanvas>
      {!minimal && !official && (
        <p className="max-w-prose text-xs text-ink-3">
            Generic helmet design generated from {driver.team ? `${driver.team.name}'s` : "team"} colours
            {spec.number != null ? ` and car number ${spec.number}` : ""}. It is not {driver.lastName}&apos;s actual helmet.
        </p>
      )}
    </div>
  );
}

export default HelmetShowcase;
