"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { EmptyState, ProvenanceNote, UnavailableState } from "@/components/ui/primitives";
import { formatUtc } from "../lib/format";
import type { LiveSessionView, SessionSummary } from "../lib/types";
import { SessionHeader } from "./session-header";
import { RaceControlFeed, WeatherPanel } from "./side-panels";
import { TimingTower } from "./timing-tower";
import { useLiveSession } from "./use-live-session";

export function SessionPicker({ sessions, current }: { sessions: SessionSummary[]; current: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!sessions.length) return null;
  const known = sessions.some((s) => s.sessionKey === current);
  return (
    <label className="flex flex-col gap-1 font-mono text-[11px] uppercase tracking-[0.15em] text-ink-3">
      Session {pending && <span className="normal-case tracking-normal text-ink-2">loading…</span>}
      <select
        className="h-10 min-w-[280px] border border-line-strong bg-surface-2 px-2 font-sans text-sm normal-case tracking-normal text-ink-1 focus-visible:outline-2 focus-visible:outline-accent"
        value={known ? current : ""}
        onChange={(e) => start(() => router.push(`/live?session=${e.target.value}`))}
      >
        {!known && <option value="">Session {current}</option>}
        {sessions.map((s) => (
          <option key={s.sessionKey} value={s.sessionKey}>
            {s.year} {s.meetingName ?? s.location} — {s.sessionName} ({formatUtc(s.dateStart).replace(/, \d\d:\d\d UTC$/, "")})
          </option>
        ))}
      </select>
    </label>
  );
}

export function LiveCentre({ initial, sessions }: { initial: LiveSessionView; sessions: SessionSummary[] }) {
  const { state, connection, error } = useLiveSession(initial);
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 flex-1">
          <SessionHeader state={state} connection={connection} />
        </div>
        <SessionPicker sessions={sessions} current={state.sessionKey} />
      </div>

      {error && (
        <p role="status" className="border border-warn/40 bg-warn/5 px-3 py-2 font-mono text-xs text-warn">
          {error}
        </p>
      )}

      {state.mode === "UNAVAILABLE" ? (
        <UnavailableState
          what={state.sessionName ? `${state.meetingName} — ${state.sessionName}` : "F1 timing"}
          reason="OpenF1 has no timing data for this session yet. Timing appears here once the provider publishes it — nothing is shown until then."
          lastUpdated={state.provenance.updatedAt ? formatUtc(state.provenance.updatedAt) : null}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            {state.timing.length ? (
              <TimingTower state={state} expanded={expanded} onToggle={(n) => setExpanded((e) => (e === n ? null : n))} />
            ) : (
              <EmptyState title="No timing rows" description="The provider returned no position or lap data for this session." />
            )}
          </div>
          <aside className="flex flex-col gap-6">
            <WeatherPanel weather={state.weather} />
            <RaceControlFeed messages={state.raceControl} />
          </aside>
        </div>
      )}

      <ProvenanceNote provenance={state.provenance} />
      <p className="-mt-4 font-mono text-[11px] text-ink-3">
        Timing data: OpenF1 (unofficial, not affiliated with Formula 1). Real-time data requires a licensed live feed; outside a live
        session this page shows the most recent completed session, labelled Historical.
      </p>
    </div>
  );
}
