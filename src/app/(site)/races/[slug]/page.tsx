import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ChampionshipBadge,
  EmptyState,
  FixtureBadge,
  ProvenanceNote,
  SectionHeader,
  Skeleton,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from "@/components/ui";
import { EntityNews } from "@/features/motorsport/components/entity-news";
import { RowsSkeleton } from "@/features/motorsport/components/page-header";
import { ResultsTable } from "@/features/motorsport/components/results-table";
import { SessionSchedule } from "@/features/motorsport/components/session-schedule";
import { CircuitSlot } from "@/features/motorsport/components/showcases";
import { StandingsTable } from "@/features/motorsport/components/standings-table";
import { NoResultsFeed } from "@/features/motorsport/components/unavailable";
import { weekendPhase } from "@/features/motorsport/lib/calendar";
import { formatDateRange } from "@/features/motorsport/lib/format";
import { cGetMeeting, cGetStandings, cNow } from "@/features/motorsport/server/cached";
import { DetailHero, FactList, HeroPill, SidePanel } from "@/features/motorsport/components/detail-hero";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const m = await cGetMeeting(slug);
  if (!m) return { title: "Race not found" };
  return {
    title: `${m.season} ${m.name} — ${m.championship} round ${m.round}`,
    description: `${m.championship} ${m.season} ${m.name} at ${m.circuit.name}: schedule, results, starting grid and standings.`,
  };
}

export default function RacePage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="page-container pb-16 pt-10" aria-busy="true">
          <Skeleton className="h-48 w-full" />
          <RowsSkeleton rows={10} />
        </div>
      }
    >
      <RaceView params={params} />
    </Suspense>
  );
}

const CHAMP_COLOR: Record<string, string> = {"F1":"#d02e23","F2":"#2f9ff0","F3":"#4cbf2e"};

async function RaceView({ params }: { params: Params }) {
  const { slug } = await params;
  const m = await cGetMeeting(slug);
  if (!m) notFound();
  const nowIso = await cNow();
  const phase = weekendPhase(m, new Date(nowIso));
  const isF1 = m.championship === "F1";
  const race = m.results.RACE ?? [];
  const sprint = m.results.SPRINT ?? [];
  const quali = m.results.QUALIFYING ?? [];
  const hasGrid = race.some((r) => r.gridPosition != null);
  const tabs = [
    race.length && { value: "race", label: "Race", node: <ResultsTable rows={race} mode="race" caption="Race classification" /> },
    hasGrid && { value: "grid", label: "Starting grid", node: <ResultsTable rows={race} mode="grid" caption="Starting grid" /> },
    quali.length && { value: "qualifying", label: "Qualifying", node: <ResultsTable rows={quali} mode="qualifying" caption="Qualifying" /> },
    sprint.length && { value: "sprint", label: "Sprint", node: <ResultsTable rows={sprint} mode="race" caption="Sprint classification" /> },
  ].filter(Boolean) as { value: string; label: string; node: React.ReactNode }[];

  const [drivers, teams] =
    isF1 && race.length
      ? await Promise.all([cGetStandings("F1", m.season, "DRIVER", m.round), cGetStandings("F1", m.season, "TEAM", m.round)])
      : [null, null];

  return (
    <article>
      <DetailHero
        color={CHAMP_COLOR[m.championship] ?? null}
        watermark={m.round}
        labelledBy="race-h"
        eyebrow={
          <>
            <nav aria-label="Breadcrumb" className="w-full text-sm font-semibold text-[#3b4157]">
              <Link href={`/races?c=${m.championship}&season=${m.season}`} className="underline-offset-2 hover:underline">
                {m.championship} {m.season} calendar
              </Link>
              <span aria-hidden className="mx-2">/</span>
              <span>Round {m.round}</span>
            </nav>
            <ChampionshipBadge code={m.championship} />
            <HeroPill className="py-0.5 text-xs">Round {m.round}</HeroPill>
            <HeroPill className="py-0.5 text-xs">{formatDateRange(m.startDate, m.endDate)}</HeroPill>
            <HeroPill className={phase === "ONGOING" ? "bg-accent py-0.5 text-xs text-white" : phase === "UPCOMING" ? "bg-sun py-0.5 text-xs" : "bg-grass py-0.5 text-xs"}>
              {phase === "ONGOING" ? "This weekend" : phase === "UPCOMING" ? "Upcoming" : "Completed"}
            </HeroPill>
            {m.provenance.isFixture && <FixtureBadge />}
          </>
        }
        script={m.officialName && m.officialName !== m.name ? m.officialName : undefined}
        title={m.name}
      >
        <p className="font-semibold text-[#3b4157]">
          <Link href={`/races?circuit=${m.circuit.slug}`} className="font-bold text-[#101421] underline-offset-2 hover:underline">
            {m.circuit.name}
          </Link>
          {[m.circuit.locality, m.country].filter(Boolean).length ? ` · ${[m.circuit.locality, m.country].filter(Boolean).join(", ")}` : ""}
        </p>
        <ProvenanceNote provenance={m.provenance} />
      </DetailHero>

      <div className="page-container grid gap-12 py-12 lg:grid-cols-12">
        <div className="min-w-0 flex flex-col gap-12 lg:col-span-8">
          <section aria-labelledby="results-h">
            <SectionHeader eyebrow="Classification" title={<span id="results-h">Session results</span>} />
            {tabs.length ? (
              <Tabs defaultValue={tabs[0]!.value}>
                <TabList label="Session results">
                  {tabs.map((t) => (
                    <Tab key={t.value} value={t.value}>
                      {t.label}
                    </Tab>
                  ))}
                </TabList>
                {tabs.map((t) => (
                  <TabPanel key={t.value} value={t.value} className="pt-4">
                    {t.node}
                  </TabPanel>
                ))}
              </Tabs>
            ) : !isF1 ? (
              <NoResultsFeed championship={m.championship} what="results" />
            ) : (
              <EmptyState
                title={phase === "UPCOMING" ? "Not run yet" : "No results synced"}
                description={phase === "UPCOMING" ? "Results appear here after each session." : "This event's results are not in the database yet."}
              />
            )}
            {tabs.length > 0 && (
              <p className="type-meta mt-2">Source: Jolpica F1 API. Practice sessions have no classification feed. Grid “PL” = pit-lane start.</p>
            )}
          </section>

          {/* 3D circuit (layout derived by Live from OpenF1 location data; F1 venues only) */}
          <Suspense fallback={<Skeleton className="aspect-[16/10] w-full" />}>
            <CircuitSlot circuitSlug={m.circuit.slug} circuitName={m.circuit.name} />
          </Suspense>

          {isF1 && race.length > 0 && (
            <section aria-labelledby="standings-h">
              <SectionHeader eyebrow={`After round ${m.round}`} title={<span id="standings-h">Championship standings</span>} />
              <div className="grid gap-6 xl:grid-cols-2">
                {drivers ? <StandingsTable table={drivers} limit={10} /> : <EmptyState title="Driver standings not synced" />}
                {teams ? <StandingsTable table={teams} /> : <EmptyState title="Team standings not synced" />}
              </div>
            </section>
          )}
          {!isF1 && (
            <section aria-labelledby="standings-h">
              <SectionHeader eyebrow={`After round ${m.round}`} title={<span id="standings-h">Championship standings</span>} />
              <NoResultsFeed championship={m.championship} what="standings" />
            </section>
          )}

          <section aria-labelledby="news-h">
            <SectionHeader eyebrow="Coverage" title={<span id="news-h">Event news</span>} />
            <Suspense fallback={<RowsSkeleton rows={4} />}>
              <EntityNews kind="meeting" slug={m.slug} label={m.name} />
            </Suspense>
          </section>
        </div>

        <aside className="min-w-0 flex flex-col gap-8 lg:col-span-4">
          <section aria-labelledby="schedule-h">
            <h2 id="schedule-h" className="mb-3 font-display text-xl uppercase text-ink-1">
              Weekend schedule
            </h2>
            {m.sessions.length ? (
              <SessionSchedule sessions={m.sessions} timeZone={m.timeZone} nowIso={nowIso} />
            ) : (
              <EmptyState title="No sessions published" />
            )}
            {m.timeZone && <p className="type-meta mt-2">Local = track time ({m.timeZone}).</p>}
            {m.provenance.isFixture && <p className="type-meta mt-1">Fixture timetable — not an official schedule.</p>}
          </section>

          <SidePanel id="circuit-h" title="Circuit" tone="bg-sky">
            <FactList
              rows={[
                ["Name", m.circuit.name],
                ["Location", [m.circuit.locality, m.circuit.country].filter(Boolean).join(", ") || null],
                ["Length", m.circuit.lengthKm != null ? `${m.circuit.lengthKm} km` : null],
                ["Turns", m.circuit.turns != null ? String(m.circuit.turns) : null],
              ]}
            />
            <Link href={`/races?circuit=${m.circuit.slug}`} className="pill mt-4 inline-flex border-2 border-line-strong bg-sun px-4 py-1.5 text-sm font-bold text-[#101421] shadow-sticker-sm hover:bg-sun-soft">
              All events at this circuit →
            </Link>
          </SidePanel>

          {(m.prev || m.next) && (
            <nav aria-label="Adjacent rounds" className="grid grid-cols-2 gap-3 text-sm font-bold">
              {m.prev ? (
                <Link href={`/races/${m.prev.slug}`} className="sticker-sm sticker-hover p-3">
                  <span className="type-meta block">← Previous</span>
                  {m.prev.name}
                </Link>
              ) : (
                <span />
              )}
              {m.next ? (
                <Link href={`/races/${m.next.slug}`} className="sticker-sm sticker-hover p-3 text-right">
                  <span className="type-meta block">Next →</span>
                  {m.next.name}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </aside>
      </div>
    </article>
  );
}
