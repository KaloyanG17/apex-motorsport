import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChampionshipCodeSchema, type ChampionshipCode } from "@/contracts/common";
import { ChampionshipBadge, EmptyState, SectionHeader } from "@/components/ui";
import { MeetingList } from "@/features/motorsport/components/meeting-list";
import { PageHeader, RowsSkeleton } from "@/features/motorsport/components/page-header";
import { SeriesNav } from "@/features/motorsport/components/series-nav";
import { StandingsTable } from "@/features/motorsport/components/standings-table";
import { NoResultsFeed } from "@/features/motorsport/components/unavailable";
import { weekendPhase } from "@/features/motorsport/lib/calendar";
import { seasonFromParams } from "@/features/motorsport/lib/params";
import { cGetCurrentSeason, cGetStandings, cListMeetings, cListSeasons, cNow } from "@/features/motorsport/server/cached";

type Params = Promise<{ code: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

const NAMES: Record<ChampionshipCode, string> = { F1: "Formula 1", F2: "Formula 2", F3: "Formula 3" };

function parseCode(raw: string): ChampionshipCode | null {
  const r = ChampionshipCodeSchema.safeParse(raw.toUpperCase());
  return r.success ? r.data : null;
}

export async function generateStaticParams() {
  return [{ code: "F1" }, { code: "F2" }, { code: "F3" }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const code = parseCode((await params).code);
  if (!code) return { title: "Championship not found" };
  return {
    title: `${NAMES[code]} standings`,
    description: `${NAMES[code]} drivers' and teams' championship standings and season calendar progress.`,
  };
}

export default function ChampionshipPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  return (
    <div className="page-container pb-16">
      <Suspense fallback={<RowsSkeleton rows={14} />}>
        <ChampionshipView params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ChampionshipView({ params, searchParams }: { params: Params; searchParams: SP }) {
  const code = parseCode((await params).code);
  if (!code) notFound();
  const sp = await searchParams;
  const [seasons, current, nowIso] = await Promise.all([cListSeasons(code), cGetCurrentSeason(code), cNow()]);
  const season = seasonFromParams(sp) ?? current;
  const [drivers, teams, meetings] = await Promise.all([
    cGetStandings(code, season, "DRIVER"),
    cGetStandings(code, season, "TEAM"),
    cListMeetings(code, season),
  ]);
  const done = meetings.filter((m) => weekendPhase(m, new Date(nowIso)) === "COMPLETED").length;

  return (
    <>
      <PageHeader eyebrow={`${season} season`} title={<span className="flex items-center gap-3"><ChampionshipBadge code={code} className="h-7 px-2 text-base" />{NAMES[code]}</span>}>
        {meetings.length ? `${done} of ${meetings.length} rounds completed.` : "No calendar synced for this season."}
        {drivers ? ` Standings after round ${drivers.afterRound}.` : ""}
      </PageHeader>
      <SeriesNav basePath="/championships" pathFor={(c) => `/championships/${c}`} championship={code} seasons={seasons} season={season} />
      {meetings.length > 0 && (
        <div className="mt-4 h-3 overflow-hidden rounded-full border-2 border-line-strong bg-surface-1" role="progressbar" aria-label="Season progress" aria-valuemin={0} aria-valuemax={meetings.length} aria-valuenow={done}>
          <div className="h-full rounded-full bg-accent" style={{ width: `${(done / meetings.length) * 100}%` }} />
        </div>
      )}
      <div className="mt-10 grid gap-12 xl:grid-cols-12">
        <section aria-labelledby="drivers-h" className="xl:col-span-7">
          <SectionHeader eyebrow="Drivers' championship" title={<span id="drivers-h">Driver standings</span>} />
          {drivers ? <StandingsTable table={drivers} /> : code === "F1" ? <EmptyState title="No standings synced" description={`F1 ${season} standings are not in the database.`} /> : <NoResultsFeed championship={code} what="driver standings" />}
        </section>
        <section aria-labelledby="teams-h" className="xl:col-span-5">
          <SectionHeader eyebrow="Teams' championship" title={<span id="teams-h">Team standings</span>} />
          {teams ? <StandingsTable table={teams} /> : code === "F1" ? <EmptyState title="No standings synced" /> : <NoResultsFeed championship={code} what="team standings" />}
        </section>
      </div>
      <section aria-labelledby="calendar-h" className="mt-12">
        <SectionHeader
          eyebrow="Calendar"
          title={<span id="calendar-h">Rounds</span>}
          action={
            <Link href={`/races?c=${code}&season=${season}`} className="pill inline-flex border-2 border-line-strong bg-sun px-4 py-1.5 text-sm font-bold text-[#101421] shadow-sticker-sm hover:bg-sun-soft">
              Full calendar →
            </Link>
          }
        />
        {meetings.length ? <MeetingList meetings={meetings} nowIso={nowIso} /> : <EmptyState title="No calendar" />}
      </section>
    </>
  );
}
