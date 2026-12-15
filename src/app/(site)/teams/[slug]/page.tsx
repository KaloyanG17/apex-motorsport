import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import {
  ChampionshipBadge,
  EmptyState,
  FixtureBadge,
  ProvenanceNote,
  SectionHeader,
  Skeleton,
  Table,
  TableBody,
  TableHead,
  Td,
  Th,
  Tr,
} from "@/components/ui";
import { DriverCard } from "@/features/motorsport/components/driver-card";
import { EntityNews } from "@/features/motorsport/components/entity-news";
import { FollowButton } from "@/features/motorsport/components/follow-button";
import { RowsSkeleton } from "@/features/motorsport/components/page-header";
import { ResultsTable } from "@/features/motorsport/components/results-table";
import { TeamCarSlot } from "@/features/motorsport/components/showcases";
import { StandingsTable } from "@/features/motorsport/components/standings-table";
import { NoResultsFeed } from "@/features/motorsport/components/unavailable";
import { formatPoints, ordinal } from "@/features/motorsport/lib/format";
import { cGetStandings, cGetTeamProfile } from "@/features/motorsport/server/cached";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const t = await cGetTeamProfile(slug);
  if (!t) return { title: "Team not found" };
  return {
    title: `${t.name}${t.championship ? ` — ${t.championship} team` : ""}`,
    description: `${t.name}: driver line-up, results, standings and season history.`,
  };
}

export default function TeamPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="page-container pb-16 pt-10" aria-busy="true">
          <Skeleton className="h-56 w-full" />
          <RowsSkeleton rows={8} />
        </div>
      }
    >
      <TeamProfileView params={params} />
    </Suspense>
  );
}

async function TeamProfileView({ params }: { params: Params }) {
  const { slug } = await params;
  const t = await cGetTeamProfile(slug);
  if (!t) notFound();
  const standings = t.championship && t.currentSeason ? await cGetStandings(t.championship, t.currentSeason, "TEAM") : null;
  const isF1 = t.championship === "F1";

  return (
    <article style={{ "--team": t.primaryColor } as CSSProperties}>
      <header className="relative overflow-hidden border-b border-line bg-surface-1">
        <span aria-hidden className="absolute inset-x-0 top-0 flex h-1.5">
          <span className="flex-1" style={{ backgroundColor: t.primaryColor }} />
          {t.secondaryColor && <span className="w-1/5" style={{ backgroundColor: t.secondaryColor }} />}
        </span>
        <div className="page-container flex flex-col gap-4 py-12">
          <p className="type-eyebrow flex flex-wrap items-center gap-2">
            {t.championship && <ChampionshipBadge code={t.championship} />}
            {t.currentSeason && <span>{t.currentSeason} entry</span>}
            {t.provenance.isFixture && <FixtureBadge />}
          </p>
          <h1 className="type-hero text-ink-1">{t.name}</h1>
          {t.fullName && <p className="text-ink-2">{t.fullName}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-2 type-meta">
              <span aria-hidden className="size-3" style={{ backgroundColor: t.primaryColor }} />
              {t.primaryColor}
              {t.secondaryColor && (
                <>
                  <span aria-hidden className="ml-2 size-3" style={{ backgroundColor: t.secondaryColor }} />
                  {t.secondaryColor}
                </>
              )}
            </span>
            <FollowButton entityKind="TEAM" entityId={t.slug} label={t.name} />
          </div>
          <ProvenanceNote provenance={t.provenance} />
        </div>
      </header>

      <div className="page-container grid gap-12 py-10 lg:grid-cols-12">
        <div className="flex flex-col gap-12 lg:col-span-8">
          <section aria-labelledby="lineup-h">
            <SectionHeader eyebrow={t.currentSeason ? `${t.currentSeason} season` : "Line-up"} title={<span id="lineup-h">Drivers</span>} />
            {t.drivers.length ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {t.drivers.map((d) => (
                  <DriverCard key={d.id} driver={d} />
                ))}
              </div>
            ) : (
              <EmptyState title="No drivers entered" />
            )}
          </section>

          {/* 3D car showcase (Three.js feature; representative model unless an official asset exists) */}
          {t.championship && (
            <Suspense fallback={<Skeleton className="aspect-[16/10] w-full" />}>
              <TeamCarSlot team={{ id: t.id, slug: t.slug, name: t.name, logoUrl: t.logoUrl, primaryColor: t.primaryColor, secondaryColor: t.secondaryColor, championship: t.championship }} season={t.currentSeason ?? undefined} championship={t.championship} />
            </Suspense>
          )}

          <section aria-labelledby="results-h">
            <SectionHeader eyebrow="Grands Prix" title={<span id="results-h">Recent results</span>} />
            {t.recentResults.length ? (
              <ResultsTable rows={t.recentResults} mode="driver-recent" caption={`${t.name} recent results`} />
            ) : t.championship && !isF1 ? (
              <NoResultsFeed championship={t.championship} what="results" />
            ) : (
              <EmptyState title="No results" />
            )}
          </section>

          <section aria-labelledby="news-h">
            <SectionHeader eyebrow="Coverage" title={<span id="news-h">Latest news</span>} />
            <Suspense fallback={<RowsSkeleton rows={4} />}>
              <EntityNews kind="team" slug={t.slug} label={t.name} />
            </Suspense>
          </section>
        </div>

        <aside className="flex flex-col gap-10 lg:col-span-4">
          <section aria-labelledby="standings-h">
            <h2 id="standings-h" className="type-eyebrow mb-3">
              {t.championship} {t.currentSeason} constructors
            </h2>
            {standings ? (
              <StandingsTable table={standings} highlightSlug={t.slug} />
            ) : t.championship && !isF1 ? (
              <NoResultsFeed championship={t.championship} what="team standings" />
            ) : (
              <EmptyState title="No standings synced" />
            )}
          </section>

          <section aria-labelledby="history-h">
            <h2 id="history-h" className="type-eyebrow mb-3">
              History by season
            </h2>
            <Table caption="Team history by season" captionHidden dense>
              <TableHead>
                <Tr>
                  <Th>Season</Th>
                  <Th>Entry</Th>
                  <Th numeric>Pos</Th>
                  <Th numeric>Pts</Th>
                </Tr>
              </TableHead>
              <TableBody>
                {t.seasons.map((s) => (
                  <Tr key={`${s.year}-${s.championship}`}>
                    <Td className="type-data">{s.year}</Td>
                    <Td muted>{s.entryName}</Td>
                    <Td numeric>{s.position ? ordinal(s.position) : "—"}</Td>
                    <Td numeric>{formatPoints(s.points)}</Td>
                  </Tr>
                ))}
              </TableBody>
            </Table>
            <p className="type-meta mt-2">
              Seasons listed are those in which a synced driver raced for this entrant. Positions from Jolpica constructors&apos; standings.
            </p>
            {isF1 && (
              <Link href={`/championships/F1`} className="type-meta mt-3 inline-block hover:text-ink-1">
                Full F1 standings →
              </Link>
            )}
          </section>
        </aside>
      </div>
    </article>
  );
}
