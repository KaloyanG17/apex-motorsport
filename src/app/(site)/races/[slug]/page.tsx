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
      <header className="border-b border-line bg-surface-1">
        <div className="page-container flex flex-col gap-4 py-10">
          <nav aria-label="Breadcrumb" className="type-meta flex flex-wrap items-center gap-2">
            <Link href={`/races?c=${m.championship}&season=${m.season}`} className="hover:text-ink-1">
              {m.championship} {m.season} calendar
            </Link>
            <span aria-hidden>/</span>
            <span>Round {m.round}</span>
          </nav>
          <p className="type-eyebrow flex flex-wrap items-center gap-2">
            <ChampionshipBadge code={m.championship} />
            <span>Round {m.round}</span>
            <span>· {formatDateRange(m.startDate, m.endDate)}</span>
            <span className={phase === "ONGOING" ? "text-accent" : undefined}>
              · {phase === "ONGOING" ? "This weekend" : phase === "UPCOMING" ? "Upcoming" : "Completed"}
            </span>
            {m.provenance.isFixture && <FixtureBadge />}
          </p>
          <h1 className="type-hero text-ink-1">{m.name}</h1>
          {m.officialName && <p className="text-sm text-ink-2">{m.officialName}</p>}
          <p className="text-ink-2">
            <Link href={`/races?circuit=${m.circuit.slug}`} className="font-semibold text-ink-1 hover:underline">
              {m.circuit.name}
            </Link>
            {[m.circuit.locality, m.country].filter(Boolean).length ? ` · ${[m.circuit.locality, m.country].filter(Boolean).join(", ")}` : ""}
          </p>
          <ProvenanceNote provenance={m.provenance} />
        </div>
      </header>

      <div className="page-container grid gap-12 py-10 lg:grid-cols-12">
        <div className="flex flex-col gap-12 lg:col-span-8">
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

        <aside className="flex flex-col gap-10 lg:col-span-4">
          <section aria-labelledby="schedule-h">
            <h2 id="schedule-h" className="type-eyebrow mb-3">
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

          <section aria-labelledby="circuit-h">
            <h2 id="circuit-h" className="type-eyebrow mb-3">
              Circuit
            </h2>
            <dl className="divide-y divide-line border-y border-line text-sm">
              {[
                ["Name", m.circuit.name],
                ["Location", [m.circuit.locality, m.circuit.country].filter(Boolean).join(", ") || null],
                ["Length", m.circuit.lengthKm != null ? `${m.circuit.lengthKm} km` : null],
                ["Turns", m.circuit.turns != null ? String(m.circuit.turns) : null],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-ink-3">{k}</dt>
                  <dd className="text-right text-ink-1">{v ?? "—"}</dd>
                </div>
              ))}
            </dl>
            <Link href={`/races?circuit=${m.circuit.slug}`} className="type-meta mt-3 inline-block hover:text-ink-1">
              All events at this circuit →
            </Link>
          </section>

          {(m.prev || m.next) && (
            <nav aria-label="Adjacent rounds" className="grid grid-cols-2 gap-px border border-line bg-line text-sm">
              {m.prev ? (
                <Link href={`/races/${m.prev.slug}`} className="bg-surface-1 p-3 hover:bg-surface-2">
                  <span className="type-meta block">← Previous</span>
                  {m.prev.name}
                </Link>
              ) : (
                <span className="bg-surface-1" />
              )}
              {m.next ? (
                <Link href={`/races/${m.next.slug}`} className="bg-surface-1 p-3 text-right hover:bg-surface-2">
                  <span className="type-meta block">Next →</span>
                  {m.next.name}
                </Link>
              ) : (
                <span className="bg-surface-1" />
              )}
            </nav>
          )}
        </aside>
      </div>
    </article>
  );
}
