import { ChampionshipBadge } from "@/components/ui";
import { LiveDot } from "@/components/ui/live-dot";
import { cn } from "@/lib/utils";
import { formatUtc } from "../lib/format";
import type { LiveSessionView } from "../lib/types";
import type { Connection } from "./use-live-session";

/** Mode badge: pulsing LIVE only when the server says LIVE (fresh data inside the session window). */
export function ModeBadge({ state, connection }: { state: LiveSessionView; connection?: Connection }) {
  if (state.mode === "LIVE") {
    return (
      <span className="inline-flex items-center gap-2 border border-live/60 bg-live/10 px-2 py-1">
        <LiveDot label="Live" tone="live" />
        {connection === "reconnecting" && <span className="font-mono text-[11px] text-ink-2">· reconnecting…</span>}
      </span>
    );
  }
  if (state.mode === "HISTORICAL") {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 rounded-full border-2 border-line-strong bg-sun-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#101421]">
        <span className="font-bold text-ink-1">Historical</span>
        <span>— {state.sessionName}</span>
        <span className="normal-case tracking-normal text-ink-3">· last updated {formatUtc(state.provenance.updatedAt)}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border-2 border-line-strong bg-surface-1 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-ink-2">
      No data
    </span>
  );
}

const TRACK_TONE: Record<string, string> = {
  GREEN: "text-ok border-ok/50",
  YELLOW: "text-warn border-warn/50",
  "DOUBLE YELLOW": "text-warn border-warn/50",
  RED: "text-live border-live/60",
  "SAFETY CAR": "text-warn border-warn/50",
  "VIRTUAL SAFETY CAR": "text-warn border-warn/50",
  CHEQUERED: "text-ink-1 border-line-strong",
};

export function SessionHeader({ state, connection }: { state: LiveSessionView; connection: Connection }) {
  const i = state.insights;
  return (
    <header className="sticker p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <ChampionshipBadge code="F1" />
        <ModeBadge state={state} connection={connection} />
        {i?.trackStatus && state.mode === "LIVE" && (
          <span className={cn("rounded-full border-2 px-3 py-1 text-[11px] font-bold uppercase tracking-wide", TRACK_TONE[i.trackStatus] ?? "text-ink-2 border-line")}>
            {i.trackStatus}
          </span>
        )}
      </div>
      <h1 className="mt-3 font-display text-3xl uppercase leading-none text-ink-1 md:text-5xl">
        {state.meetingName || "Live timing"}
      </h1>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-2 font-mono text-sm text-ink-2">
        <span className="font-display text-lg font-semibold uppercase text-ink-1">{state.sessionName}</span>
        {state.status && (
          <span>
            <span className="text-ink-3">Status </span>
            {state.status}
          </span>
        )}
        {state.lap != null && (
          <span className="tabular">
            <span className="text-ink-3">Lap </span>
            <span className="text-ink-1">{state.lap}</span>
            {state.totalLaps != null && <span className="text-ink-3"> / {state.totalLaps}</span>}
          </span>
        )}
        {i && (
          <span className="text-ink-3">
            {i.circuitShortName} · {i.countryName} · {formatUtc(i.dateStart)}
          </span>
        )}
      </div>
    </header>
  );
}
