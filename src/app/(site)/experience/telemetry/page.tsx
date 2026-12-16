import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { TelemetryLap } from "@/contracts/live";
import { EmptyState, ProvenanceNote, Skeleton, UnavailableState } from "@/components/ui/primitives";
import { cn, slugify } from "@/lib/utils";
import {
  getCircuitLayout,
  getSessionDrivers,
  getTelemetryLap,
  listRecentSessions,
  type CircuitLayout,
  type SessionDriver,
  type SessionSummary,
} from "@/features/live/server";
import { TelemetryReplay } from "@/features/three";
import { ExperienceHeader, PageFrame, one, type SearchParams } from "../_components/shell";

export const metadata: Metadata = {
  title: "Telemetry replay · 3D Experience",
  description: "Replay a real F1 lap from OpenF1 car data: position, speed, throttle, brake, gear and RPM.",
};

export default function TelemetryPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <PageFrame>
      <ExperienceHeader
        eyebrow="3D · Telemetry"
        title="Telemetry replay"
        intro="Pick a recent F1 session, a driver and a lap. The replay uses OpenF1 car data (~3.7 Hz) and location samples; nothing is simulated or interpolated beyond the gaps between real samples."
      />
      <Suspense fallback={<Skeleton className="aspect-[16/9] w-full" />}>
        <TelemetryContent searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}

const href = (p: { session?: string | null; driver?: number | null; lap?: number | null }) => {
  const q = new URLSearchParams();
  if (p.session) q.set("session", p.session);
  if (p.driver != null) q.set("driver", String(p.driver));
  if (p.lap != null) q.set("lap", String(p.lap));
  return `/experience/telemetry?${q.toString()}`;
};

const rowCls = (active: boolean) =>
  cn("flex items-center justify-between gap-2 px-3 py-2 transition-colors", active ? "bg-surface-3 shadow-[inset_2px_0_0_var(--color-accent)]" : "hover:bg-surface-2");

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="grid content-start gap-2">
      <p className="-rotate-2 font-script text-2xl font-bold normal-case tracking-normal text-accent">
        <span className="text-accent">{String(n).padStart(2, "0")}</span> {title}
      </p>
      {children}
    </section>
  );
}

async function TelemetryContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const sessionKey = one(sp.session);
  const driverNum = Number(one(sp.driver));
  const driverNumber = Number.isInteger(driverNum) && driverNum > 0 ? driverNum : null;
  const lapNum = Number(one(sp.lap));
  const lapNumber = Number.isInteger(lapNum) && lapNum > 0 ? lapNum : null;

  let sessions: SessionSummary[] = [];
  try {
    sessions = await listRecentSessions(20);
  } catch {
    return <UnavailableState what="F1 sessions" reason="The OpenF1 provider couldn't be reached, so sessions and telemetry can't be listed right now." />;
  }
  if (sessions.length === 0) {
    return <EmptyState title="No sessions available" description="OpenF1 returned no recent F1 sessions. Telemetry replays appear here once session data exists." />;
  }
  const session = sessions.find((s) => s.sessionKey === sessionKey) ?? null;

  let drivers: SessionDriver[] = [];
  if (session) drivers = await getSessionDrivers(session.sessionKey).catch(() => []);
  const driver = drivers.find((d) => d.driverNumber === driverNumber) ?? null;

  let lap: TelemetryLap | null = null;
  let layout: CircuitLayout | null = null;
  let telemetryFailed = false;
  if (session && driver) {
    const [lapRes, layoutRes] = await Promise.allSettled([
      getTelemetryLap(session.sessionKey, driver.driverNumber, lapNumber ?? undefined),
      getCircuitLayout(slugify(session.circuitShortName)),
    ]);
    if (lapRes.status === "fulfilled") lap = lapRes.value;
    else telemetryFailed = true;
    if (layoutRes.status === "fulfilled") layout = layoutRes.value;
  }

  return (
    <div className="grid gap-8">
      <div className="grid gap-6 md:grid-cols-3">
        <Step n={1} title="Session">
          <ul className="grid max-h-72 gap-px overflow-y-auto border border-line bg-line">
            {sessions.map((s) => (
              <li key={s.sessionKey} className="bg-surface-1">
                <Link href={href({ session: s.sessionKey })} aria-current={s.sessionKey === session?.sessionKey ? "page" : undefined} className={rowCls(s.sessionKey === session?.sessionKey)}>
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-ink-1">{s.meetingName ?? s.location}</span>
                    <span className="block truncate font-mono text-[10px] uppercase text-ink-3">
                      {s.sessionName} · {s.year}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Step>
        <Step n={2} title="Driver">
          {!session ? (
            <p className="border border-dashed border-line p-4 text-sm text-ink-3">Choose a session first.</p>
          ) : drivers.length === 0 ? (
            <p className="border border-dashed border-line p-4 text-sm text-ink-3">No drivers found for this session.</p>
          ) : (
            <ul className="grid max-h-72 grid-cols-2 gap-px overflow-y-auto border border-line bg-line">
              {drivers.map((d) => (
                <li key={d.driverNumber} className="bg-surface-1">
                  <Link href={href({ session: session.sessionKey, driver: d.driverNumber })} aria-current={d.driverNumber === driver?.driverNumber ? "page" : undefined} className={rowCls(d.driverNumber === driver?.driverNumber)}>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="h-4 w-0.5 shrink-0" style={{ backgroundColor: d.teamColor ? `#${d.teamColor.replace("#", "")}` : "var(--color-line-strong)" }} aria-hidden />
                      <span className="font-mono text-[11px] text-ink-3 tabular">{d.driverNumber}</span>
                      <span className="truncate text-sm text-ink-1">{d.code ?? d.fullName ?? "—"}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Step>
        <Step n={3} title="Lap">
          {!session || !driver ? (
            <p className="border border-dashed border-line p-4 text-sm text-ink-3">Choose a driver to load their fastest lap.</p>
          ) : (
            <form action="/experience/telemetry" className="flex items-end gap-2 rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm p-3">
              <input type="hidden" name="session" value={session.sessionKey} />
              <input type="hidden" name="driver" value={driver.driverNumber} />
              <label className="grid flex-1 gap-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-3">Lap number (blank = fastest)</span>
                <input
                  type="number"
                  name="lap"
                  min={1}
                  defaultValue={lapNumber ?? ""}
                  className="h-9 rounded-full border-2 border-line-strong bg-surface-1 px-3 font-mono text-sm shadow-[var(--shadow-sticker-sm)] text-ink-1 tabular focus-visible:outline-2 focus-visible:outline-accent"
                />
              </label>
              <button type="submit" className="h-9 bg-accent px-4 font-display text-sm font-semibold uppercase text-accent-ink hover:bg-accent/90">
                Load
              </button>
            </form>
          )}
        </Step>
      </div>

      {session && driver && (
        <section aria-label="Replay">
          {telemetryFailed ? (
            <UnavailableState what="Telemetry" reason="The OpenF1 provider couldn't be reached for this lap. Please try again later." />
          ) : !lap ? (
            <EmptyState
              title="No telemetry for this lap"
              description={lapNumber ? `OpenF1 has no lap ${lapNumber} with timing for this driver in this session.` : "OpenF1 has no timed lap with car data for this driver in this session."}
            />
          ) : (
            <div className="grid gap-2">
              <TelemetryReplay
                layout={layout}
                lap={lap}
                color={driver.teamColor ? `#${driver.teamColor.replace("#", "")}` : undefined}
                driverLabel={`${driver.code ?? `#${driver.driverNumber}`} · Lap ${lap.lap} · ${session.meetingName ?? session.location} ${session.sessionName}`}
              />
              <ProvenanceNote provenance={lap.provenance} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
