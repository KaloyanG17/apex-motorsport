import { cn } from "@/lib/utils";
import { formatUtc } from "../lib/format";
import type { LiveSessionView } from "../lib/types";
import type { Connection } from "./use-live-session";

/** Mode badge: pulsing LIVE only when the server says LIVE (fresh data inside the session window). */
export function ModeBadge({ state, connection }: { state: LiveSessionView; connection?: Connection }) {
  if (state.mode === "LIVE") {
    return (
      <span className="inline-flex items-center gap-2 bg-live px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-white">
        <span className="relative flex h-2 w-2" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
        Live
        {connection === "reconnecting" && <span className="font-normal normal-case tracking-normal">· reconnecting…</span>}
      </span>
    );
  }
  if (state.mode === "HISTORICAL") {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 border border-line-strong bg-surface-2 px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-2">
        <span className="font-bold text-ink-1">Historical</span>
        <span>— {state.sessionName}</span>
        <span className="normal-case tracking-normal text-ink-3">· last updated {formatUtc(state.provenance.updatedAt)}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center border border-line px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-3">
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
    <header className="border-b border-line pb-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex h-5 items-center bg-f1 px-1.5 font-display text-[11px] font-bold italic tracking-wider text-white">F1</span>
        <ModeBadge state={state} connection={connection} />
        {i?.trackStatus && state.mode === "LIVE" && (
          <span className={cn("border px-2 py-1 font-mono text-[11px] uppercase tracking-wider", TRACK_TONE[i.trackStatus] ?? "text-ink-2 border-line")}>
            {i.trackStatus}
          </span>
        )}
      </div>
      <h1 className="mt-3 font-display text-3xl font-bold uppercase italic leading-none tracking-tight text-ink-1 md:text-5xl">
        {state.meetingName || "Live timing"}
      </h1>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-2 font-mono text-sm text-ink-2">
        <span className="font-display text-lg font-semibold uppercase not-italic text-ink-1">{state.sessionName}</span>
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
