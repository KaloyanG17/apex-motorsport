"use client";
import { Fragment } from "react";
import type { LiveTimingRow } from "@/contracts/live";
import { cn } from "@/lib/utils";
import { TyreBadge as UiTyreBadge } from "@/components/ui/tyre-badge";
import { formatLapTime, formatSector, timingTone, type TimingTone } from "../lib/format";
import type { LiveSessionView } from "../lib/types";
import { DriverDrilldown } from "./driver-drilldown";

const toneClass: Record<TimingTone, string> = {
  overall: "text-timing-best font-semibold",
  personal: "text-timing-pb",
  normal: "text-ink-1",
};

/** Row tyre cell — shared UI TyreBadge; "—" when the provider has no stint for the driver. */
export function TyreBadge({ tyre }: { tyre: LiveTimingRow["tyre"] }) {
  if (!tyre?.compound) return <span className="text-ink-3">—</span>;
  return <UiTyreBadge compound={tyre.compound} ageLaps={tyre.ageLaps} size="sm" />;
}

export function TimingTower({
  state,
  expanded,
  onToggle,
}: {
  state: LiveSessionView;
  expanded: number | null;
  onToggle: (driverNumber: number) => void;
}) {
  const i = state.insights;
  const raceLike = i?.isRaceLike ?? true;
  return (
    <div className="overflow-x-auto rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm">
      <table className="w-full min-w-[760px] border-collapse font-mono text-[13px] tabular">
        <caption className="sr-only">Timing for {state.sessionName}</caption>
        <thead>
          <tr className="border-b-2 border-line-strong bg-sun-soft text-left text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#101421]">
            <th scope="col" className="w-10 py-2 pl-3 pr-1 text-right">Pos</th>
            <th scope="col" className="py-2 pl-3">Driver</th>
            <th scope="col" className="py-2 text-right">{raceLike ? "Gap" : "Gap (best)"}</th>
            <th scope="col" className="py-2 text-right">Int</th>
            <th scope="col" className="py-2 text-right">Last</th>
            <th scope="col" className="py-2 text-right">Best</th>
            <th scope="col" className="py-2 text-right">S1</th>
            <th scope="col" className="py-2 text-right">S2</th>
            <th scope="col" className="py-2 text-right">S3</th>
            <th scope="col" className="py-2 pl-4">Tyre</th>
            <th scope="col" className="py-2 text-right">Pit</th>
            <th scope="col" className="py-2 pr-3 text-right" title="Best speed trap">ST</th>
          </tr>
        </thead>
        <tbody>
          {state.timing.map((r) => {
            const pb = i?.personalBestSectorsMs[r.driverNumber] ?? [null, null, null];
            const open = expanded === r.driverNumber;
            return (
              <Fragment key={r.driverNumber}>
                <tr
                  className={cn(
                    "cursor-pointer border-b border-line/60 transition-colors duration-150 ease-apex hover:bg-surface-2",
                    open && "bg-surface-2",
                  )}
                  onClick={() => onToggle(r.driverNumber)}
                >
                  <td className="py-1.5 pl-3 pr-1 text-right font-display text-base font-bold text-ink-1">{r.position ?? "—"}</td>
                  <td className="py-1.5 pl-3">
                    <button
                      type="button"
                      aria-expanded={open}
                      className="flex items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-accent"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggle(r.driverNumber);
                      }}
                    >
                      <span className="h-4 w-1" style={{ backgroundColor: r.teamColor ?? "var(--color-line-strong)" }} aria-hidden />
                      <span className="font-display text-sm font-bold tracking-wide text-ink-1">{r.code ?? `#${r.driverNumber}`}</span>
                      <span className="text-[11px] text-ink-3">{r.driverNumber}</span>
                    </button>
                  </td>
                  <td className="py-1.5 text-right text-ink-2">{r.position === 1 && raceLike ? "Leader" : (r.gapToLeader ?? "—")}</td>
                  <td className="py-1.5 text-right text-ink-2">{r.interval ?? "—"}</td>
                  <td className={cn("py-1.5 text-right", toneClass[timingTone(r.lastLapMs, i?.overallBestLapMs ?? null, r.bestLapMs)])}>
                    {formatLapTime(r.lastLapMs)}
                  </td>
                  <td className={cn("py-1.5 text-right", r.bestLapMs != null && r.bestLapMs === i?.overallBestLapMs ? toneClass.overall : "text-ink-1")}>
                    {formatLapTime(r.bestLapMs)}
                  </td>
                  {r.sectorsMs.map((s, k) => (
                    <td key={k} className={cn("py-1.5 text-right", toneClass[timingTone(s, i?.overallBestSectorsMs[k] ?? null, pb[k])])}>
                      {formatSector(s)}
                    </td>
                  ))}
                  <td className="py-1.5 pl-4">
                    <TyreBadge tyre={r.tyre} />
                  </td>
                  <td className="py-1.5 text-right text-ink-2">{r.pitStops}</td>
                  <td className="py-1.5 pr-3 text-right text-ink-2">{r.speedTrapKph ?? "—"}</td>
                </tr>
                {open && (
                  <tr className="border-b border-line bg-surface-2">
                    <td colSpan={12} className="p-0">
                      <DriverDrilldown row={r} state={state} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-line px-3 py-2 font-mono text-[10px] text-ink-3">
        <span className="text-timing-best">■</span> session best · <span className="text-timing-pb">■</span> personal best · sectors are from each driver&apos;s
        latest lap · tyre number = laps on set{raceLike ? "" : " · gaps computed from best laps"}
      </p>
    </div>
  );
}
