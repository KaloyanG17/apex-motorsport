import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, ProvenanceNote } from "@/components/ui";
import { MeetingList } from "@/features/motorsport/components/meeting-list";
import { PageHeader, RowsSkeleton } from "@/features/motorsport/components/page-header";
import { SeriesNav } from "@/features/motorsport/components/series-nav";
import { weekendPhase } from "@/features/motorsport/lib/calendar";
import { championshipFromParams, seasonFromParams, stringParam } from "@/features/motorsport/lib/params";
import { mergeProvenance } from "@/features/motorsport/server/mappers";
import { cGetCurrentSeason, cListMeetings, cListMeetingsAtCircuit, cListSeasons, cNow } from "@/features/motorsport/server/cached";

export const metadata: Metadata = {
  title: "Race calendar — F1, F2 & F3",
  description: "Season calendars for Formula 1, Formula 2 and Formula 3: rounds, circuits, dates and results.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;

export default function RacesPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="page-container pb-16">
      <PageHeader eyebrow="Calendar" title="Races" />
      <Suspense fallback={<RowsSkeleton rows={12} />}>
        <RacesIndex searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RacesIndex({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const circuitSlug = stringParam(sp, "circuit");
  const nowIso = await cNow();

  if (circuitSlug) {
    const data = await cListMeetingsAtCircuit(circuitSlug);
    if (!data) {
      return (
        <EmptyState
          title="Unknown circuit"
          description="We have no events at that circuit."
          action={
            <Link href="/races" className="type-meta underline">
              Back to the calendar
            </Link>
          }
        />
      );
    }
    return (
      <section aria-labelledby="circuit-h">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-3">
          <div>
            <p className="type-eyebrow">Circuit</p>
            <h2 id="circuit-h" className="type-h2 mt-1 text-ink-1">
              {data.circuit.name}
            </h2>
            <p className="type-meta mt-1">{[data.circuit.locality, data.circuit.country].filter(Boolean).join(" · ")}</p>
          </div>
          <Link href="/races" className="type-meta hover:text-ink-1">
            Clear circuit filter ×
          </Link>
        </div>
        {data.meetings.length ? (
          <div className="mt-4">
            <MeetingList meetings={data.meetings} nowIso={nowIso} showChampionship />
            <ProvenanceNote className="mt-3" provenance={mergeProvenance(data.meetings.map((m) => m.provenance))} />
          </div>
        ) : (
          <div className="mt-4">
            <EmptyState title="No events synced at this circuit" />
          </div>
        )}
      </section>
    );
  }

  const championship = championshipFromParams(sp);
  const [seasons, current] = await Promise.all([cListSeasons(championship), cGetCurrentSeason(championship)]);
  const season = seasonFromParams(sp) ?? current;
  const meetings = await cListMeetings(championship, season);
  const now = new Date(nowIso);
  const done = meetings.filter((m) => weekendPhase(m, now) === "COMPLETED").length;

  return (
    <>
      <SeriesNav basePath="/races" championship={championship} seasons={seasons} season={season} />
      {meetings.length ? (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <p className="type-meta">
              {championship} {season} · {meetings.length} rounds · {done} completed
            </p>
            <div className="h-1 min-w-40 flex-1 bg-surface-3" role="progressbar" aria-label="Season progress" aria-valuemin={0} aria-valuemax={meetings.length} aria-valuenow={done}>
              <div className="h-full bg-accent" style={{ width: `${(done / meetings.length) * 100}%` }} />
            </div>
          </div>
          <div className="mt-4">
            <MeetingList meetings={meetings} nowIso={nowIso} />
          </div>
          <ProvenanceNote className="mt-3" provenance={mergeProvenance(meetings.map((m) => m.provenance))} />
        </>
      ) : (
        <div className="mt-6">
          <EmptyState title="No calendar" description={`No ${championship} ${season} calendar is in the database.`} />
        </div>
      )}
    </>
  );
}
