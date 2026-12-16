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
import { DetailHero, HeroPill } from "@/features/motorsport/components/detail-hero";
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
      <DetailHero
        color={t.primaryColor}
        labelledBy="team-h"
        eyebrow={
          <>
            {t.championship && <ChampionshipBadge code={t.championship} />}
            {t.currentSeason && <HeroPill className="py-0.5 text-xs">{t.currentSeason} entry</HeroPill>}
            {t.provenance.isFixture && <FixtureBadge />}
          </>
        }
        script={t.fullName && t.fullName !== t.name ? t.fullName : undefined}
        title={t.name}
      >
        <HeroPill>
          <span aria-hidden className="size-4 rounded-full border-2 border-line-strong" style={{ backgroundColor: t.primaryColor }} />
          {t.secondaryColor && <span aria-hidden className="-ml-2.5 size-4 rounded-full border-2 border-line-strong" style={{ backgroundColor: t.secondaryColor }} />}
          <span className="font-mono text-xs">{t.primaryColor}{t.secondaryColor ? ` · ${t.secondaryColor}` : ""}</span>
        </HeroPill>
        <FollowButton entityKind="TEAM" entityId={t.slug} label={t.name} />
        <ProvenanceNote provenance={t.provenance} />
      </DetailHero>

      <div className="page-container grid gap-12 py-12 lg:grid-cols-12">
        <div className="min-w-0 flex flex-col gap-12 lg:col-span-8">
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

        <aside className="min-w-0 flex flex-col gap-8 lg:col-span-4">
          <section aria-labelledby="standings-h">
            <h2 id="standings-h" className="mb-3 font-display text-xl uppercase text-ink-1">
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
            <h2 id="history-h" className="mb-3 font-display text-xl uppercase text-ink-1">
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
              <Link href={`/championships/F1`} className="pill mt-3 inline-flex border-2 border-line-strong bg-sun px-4 py-1.5 text-sm font-bold text-[#101421] shadow-sticker-sm hover:bg-sun-soft">
                Full F1 standings →
              </Link>
            )}
          </section>
        </aside>
      </div>
    </article>
  );
}
