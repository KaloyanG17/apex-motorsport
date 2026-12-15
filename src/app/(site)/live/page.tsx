import type { Metadata } from "next";
import { Suspense } from "react";
import { ChampionshipBadge, ErrorState, UnavailableState } from "@/components/ui/primitives";
import { LiveCentre } from "@/features/live/components/live-centre";
import { LiveSkeleton } from "@/features/live/components/live-skeleton";
import { getLatestSessionState, getSessionState, listRecentSessions } from "@/features/live/server";

export const metadata: Metadata = {
  title: "Live timing",
  description: "F1 live timing centre — timing tower, race control, weather and telemetry. Honest labelling: historical when no session is live.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function LiveContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const raw = typeof sp.session === "string" ? sp.session : null;
  const key = raw && /^\d{1,7}$/.test(raw) ? raw : null;
  const result = await Promise.all([key ? getSessionState(key) : getLatestSessionState(), listRecentSessions(30).catch(() => [])]).catch(
    () => null,
  );
  if (!result) {
    return (
      <ErrorState
        title="Live timing provider unavailable"
        description="We couldn't reach OpenF1 just now (it may be rate limiting). Please try again in a minute — no timing is shown rather than stale or invented data."
      />
    );
  }
  const [state, sessions] = result;
  return <LiveCentre initial={state} sessions={sessions} />;
}

export default function LivePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-8 md:px-6">
      <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">Live centre</p>
      <Suspense fallback={<LiveSkeleton />}>
        <LiveContent searchParams={searchParams} />
      </Suspense>

      <section className="mt-12 grid gap-4 border-t border-line pt-8 md:grid-cols-2" aria-label="Feeder series">
        {(["F2", "F3"] as const).map((c) => (
          <div key={c} className="flex flex-col gap-2">
            <ChampionshipBadge code={c} />
            <UnavailableState
              what={`Formula ${c.slice(1)} live timing`}
              reason={`No live timing provider licensed for ${c}. FIA ${c} timing has no public API, so we don't show any timing rather than scrape or estimate it.`}
            />
          </div>
        ))}
      </section>
    </div>
  );
}
