"use client";

import { Suspense, useState } from "react";
import type { ChampionshipCode } from "@/contracts/common";
import type { TeamSummary } from "@/contracts/motorsport";
import { cn } from "@/lib/utils";
import { StudioCanvas } from "../core/studio-canvas";
import { useIsCompact } from "../core/hooks";
import { AuthenticityLabel } from "../core/overlays";
import { ModelErrorBoundary, OfficialModel } from "../core/official-model";
import { isOfficialAsset, type CarSpec } from "../lib/livery";
import { CAR_PRESETS, CarModel } from "../models/car";
import { TeamOverlay } from "./driver-overlay";

export interface CarShowcaseProps {
  team: TeamSummary;
  spec: CarSpec;
  championship: ChampionshipCode;
  syncGroup?: string;
  minimal?: boolean;
  className?: string;
}

export function CarShowcase({ team, spec, championship, syncGroup, minimal, className }: CarShowcaseProps) {
  const compact = useIsCompact();
  const [drsOpen, setDrsOpen] = useState(false);
  const [glbFailed, setGlbFailed] = useState(false);
  const official = isOfficialAsset(spec) && !glbFailed;
  const procedural = <CarModel spec={spec} championship={championship} drsOpen={drsOpen} detail={compact ? "low" : "high"} showHotspots={!minimal} />;

  return (
    <div className={cn("grid gap-2", className)}>
      <StudioCanvas
        ariaLabel={`Interactive 3D ${championship} car in ${team.name} colours`}
        presets={CAR_PRESETS}
        initialPreset="three-quarter"
        scale={6}
        floorY={0}
        minDistance={3.5}
        maxDistance={16}
        syncGroup={syncGroup}
        autoRotate={!syncGroup}
        shadowKey={`${spec.primary}-${championship}`}
        className="aspect-[4/3] w-full border border-line md:aspect-[16/9]"
        toolbarExtra={
          !official && (
            <>
              <span className="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden />
              <button
                type="button"
                onClick={() => setDrsOpen((v) => !v)}
                aria-pressed={drsOpen}
                className={cn(
                  "h-9 shrink-0 px-3 font-mono text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                  drsOpen ? "bg-ok/15 text-ok" : "text-ink-2 hover:bg-surface-2 hover:text-ink-1",
                )}
              >
                DRS {drsOpen ? "open" : "closed"}
              </button>
            </>
          )
        }
        overlay={
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-3 md:p-4">
            {!minimal ? <TeamOverlay team={team} championship={championship} seasonYear={spec.seasonYear} /> : <span />}
            <AuthenticityLabel official={official} credit={spec.credit} />
          </div>
        }
      >
        {official && spec.modelUrl ? (
          <ModelErrorBoundary fallback={procedural} onError={() => setGlbFailed(true)}>
            <Suspense fallback={null}>
              <OfficialModel url={spec.modelUrl} size={5.6} />
            </Suspense>
          </ModelErrorBoundary>
        ) : (
          procedural
        )}
      </StudioCanvas>
      {!minimal && !official && (
        <p className="max-w-prose text-xs text-ink-3">
          Generic open-wheel silhouette painted in {team.name} colours with {championship} proportions. It does not reproduce the
          team&apos;s real car, aerodynamics or livery.
        </p>
      )}
    </div>
  );
}

export default CarShowcase;
