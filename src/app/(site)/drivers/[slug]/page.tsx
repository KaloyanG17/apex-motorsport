import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { ExternalLink } from "lucide-react";
import {
  ChampionshipBadge,
  EmptyState,
  FixtureBadge,
  ProvenanceNote,
  SectionHeader,
  Skeleton,
  StatBlock,
  StatGrid,
} from "@/components/ui";
import { CareerTable } from "@/features/motorsport/components/career-table";
import { DriverLiveSnapshot } from "@/features/motorsport/components/driver-live-snapshot";
import { EntityNews } from "@/features/motorsport/components/entity-news";
import { FollowButton } from "@/features/motorsport/components/follow-button";
import { RowsSkeleton } from "@/features/motorsport/components/page-header";
import { DetailHero, FactList, HeroPill, SidePanel } from "@/features/motorsport/components/detail-hero";
import { ResultsTable } from "@/features/motorsport/components/results-table";
import { DriverHelmetSlot } from "@/features/motorsport/components/showcases";
import { NoResultsFeed } from "@/features/motorsport/components/unavailable";
import { ageOn, formatDate, formatDateTime, formatPoints, ordinal } from "@/features/motorsport/lib/format";
import { nationalityLabel } from "@/features/motorsport/lib/nationality";
import { cGetDriverProfile, cGetUpcomingMeetings, cNow } from "@/features/motorsport/server/cached";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const d = await cGetDriverProfile(slug);
  if (!d) return { title: "Driver not found" };
  const name = `${d.firstName} ${d.lastName}`;
  return {
    title: `${name}${d.team ? ` — ${d.team.name}` : ""}`,
    description: `${name}: profile, ${d.championship ?? "career"} season statistics, career history and latest results.`,
    openGraph: d.imageUrl ? { images: [{ url: d.imageUrl }] } : undefined,
  };
}

export default function DriverPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <DriverProfileView params={params} />
    </Suspense>
  );
}

function ProfileSkeleton() {
  return (
    <div className="page-container pb-16 pt-10" aria-busy="true">
      <Skeleton className="h-72 w-full" />
      <RowsSkeleton rows={8} />
    </div>
  );
}

async function DriverProfileView({ params }: { params: Params }) {
  const { slug } = await params;
  const d = await cGetDriverProfile(slug);
  if (!d) notFound();
  const [nowIso, upcoming] = await Promise.all([cNow(), d.championship ? cGetUpcomingMeetings(2, d.championship) : Promise.resolve([])]);
  const name = `${d.firstName} ${d.lastName}`;
  const color = d.team?.primaryColor ?? "#6B7482";
  const isF1 = d.championship === "F1";
  const stats = d.seasonStats;
  const seasonRow = stats ? d.career.find((c) => c.year === stats.season && c.championship === stats.championship) : null;
  const fixtureTeams = new Set(d.fixtureTeamSlugs);
  const nextSessions = upcoming.flatMap((m) => m.sessions.filter((s) => Date.parse(s.startsAt) > Date.parse(nowIso)).map((s) => ({ m, s }))).slice(0, 6);

  return (
    <article style={{ "--team": color } as CSSProperties}>
      {/* ── Hero ── */}
      <DetailHero
        color={color}
        watermark={d.carNumber ?? undefined}
        labelledBy="driver-h"
        eyebrow={
          <>
            {d.championship && <ChampionshipBadge code={d.championship} />}
            {d.team && (
              <Link href={`/teams/${d.team.slug}`} className="pill border-2 border-line-strong bg-white px-3 py-0.5 text-[#101421] hover:bg-sun-soft">
                <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-full border border-line-strong" style={{ backgroundColor: color }} />
                {d.team.name}
              </Link>
            )}
            {d.provenance.isFixture && <FixtureBadge />}
          </>
        }
        script={d.firstName}
        title={d.lastName}
        media={
          d.imageUrl ? (
            // OpenF1 headshot (media.formula1.com). Plain <img> until the host is in next.config images.remotePatterns.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={d.imageUrl}
              alt={`${name} headshot`}
              width={320}
              height={320}
              className="h-56 w-56 object-contain object-bottom drop-shadow-[-6px_6px_0_rgba(16,20,33,0.25)] md:h-80 md:w-80"
              referrerPolicy="no-referrer"
            />
          ) : undefined
        }
      >
        {d.carNumber != null && (
          <HeroPill className="font-poster text-2xl" style={{ backgroundColor: color, color: "#fff", textShadow: "-1px 1px 0 #101421" }}>
            #{d.carNumber}
          </HeroPill>
        )}
        {d.code && <HeroPill className="font-mono tracking-widest">{d.code}</HeroPill>}
        <FollowButton entityKind="DRIVER" entityId={d.slug} label={name} />
      </DetailHero>

      <div className="page-container grid gap-12 py-12 lg:grid-cols-12">
        <div className="min-w-0 flex flex-col gap-12 lg:col-span-8">
          {/* ── Season stats ── */}
          <section aria-labelledby="stats-h">
            <SectionHeader eyebrow={stats ? `${stats.championship} ${stats.season}` : "Season"} title={<span id="stats-h">Season statistics</span>} />
            {stats ? (
              <>
                <StatGrid>
                  <StatBlock accent={color} label="Championship" value={seasonRow?.position ? ordinal(seasonRow.position) : null} />
                  <StatBlock label="Points" value={seasonRow?.points != null ? formatPoints(seasonRow.points) : null} />
                  <StatBlock label="Wins" value={stats.wins} />
                  <StatBlock label="Podiums" value={stats.podiums} />
                  <StatBlock label="Poles" value={stats.poles} sublabel="Qualifying P1" />
                  <StatBlock label="Starts" value={stats.starts} />
                  <StatBlock label="Best finish" value={stats.bestFinish != null ? `P${stats.bestFinish}` : null} />
                  <StatBlock label="DNFs" value={stats.dnfs} />
                </StatGrid>
                <ProvenanceNote className="mt-2" provenance={{ source: "jolpica", updatedAt: d.provenance.updatedAt, isFixture: false }} />
              </>
            ) : d.championship && d.championship !== "F1" ? (
              <NoResultsFeed championship={d.championship} what="statistics" />
            ) : (
              <EmptyState title="No results yet" description="No classified sessions for this driver in the synced seasons." />
            )}
          </section>

          {isF1 && (
            <Suspense fallback={<Skeleton className="h-32" />}>
              <DriverLiveSnapshot slug={d.slug} />
            </Suspense>
          )}

          {/* 3D helmet showcase (Three.js feature; representative model unless an official asset exists) */}
          <Suspense fallback={<Skeleton className="aspect-[16/10] w-full" />}>
            <DriverHelmetSlot
              driver={{ id: d.id, slug: d.slug, firstName: d.firstName, lastName: d.lastName, code: d.code, nationality: d.nationality, imageUrl: d.imageUrl, championship: d.championship, carNumber: d.carNumber, team: d.team, provenance: d.provenance }}
              season={stats?.season}
              stats={
                stats && seasonRow
                  ? { season: stats.season, position: seasonRow.position, points: seasonRow.points, wins: seasonRow.wins }
                  : null
              }
            />
          </Suspense>

          {/* ── Career ── */}
          <section aria-labelledby="career-h">
            <SectionHeader eyebrow="Season by season" title={<span id="career-h">Career history</span>} />
            {d.career.length ? (
              <>
                <CareerTable career={d.career} fixtureTeams={fixtureTeams} />
                <p className="type-meta mt-2">
                  Positions/points are season totals from Jolpica standings; seasons before the fully-synced window show final standings only.
                </p>
              </>
            ) : (
              <EmptyState title="No career entries" />
            )}
          </section>

          {/* ── Recent results ── */}
          <section aria-labelledby="recent-h">
            <SectionHeader eyebrow="Races & sprints" title={<span id="recent-h">Recent results</span>} />
            {d.recentResults.length ? (
              <ResultsTable rows={d.recentResults} mode="driver-recent" caption={`${name} recent results`} />
            ) : d.championship && d.championship !== "F1" ? (
              <NoResultsFeed championship={d.championship} what="results" />
            ) : (
              <EmptyState title="No results" />
            )}
          </section>

          <section aria-labelledby="news-h">
            <SectionHeader eyebrow="Coverage" title={<span id="news-h">Latest news</span>} />
            <Suspense fallback={<RowsSkeleton rows={4} />}>
              <EntityNews kind="driver" slug={d.slug} label={name} />
            </Suspense>
          </section>
        </div>

        <aside className="min-w-0 flex flex-col gap-8 lg:col-span-4">
          <SidePanel id="facts-h" title="Key facts">
            <FactList
              rows={[
                ["Nationality", nationalityLabel(d.nationality)],
                ["Born", d.dateOfBirth ? `${formatDate(d.dateOfBirth)} (age ${ageOn(d.dateOfBirth, nowIso)})` : null],
                ["Car number", d.carNumber != null ? String(d.carNumber) : null],
                ["Team", d.team?.name ?? null],
                ["Championship", d.championship ?? null],
              ]}
            />
            <ProvenanceNote className="mt-3" provenance={d.provenance} />
          </SidePanel>

          {(d.wikipediaUrl || d.socials) && (
            <SidePanel id="links-h" title="Biography & links" tone="bg-sky">
              <ul className="flex flex-col gap-2 text-sm font-semibold">
                {d.wikipediaUrl && (
                  <li>
                    <a href={d.wikipediaUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-ink-1 hover:underline">
                      Read biography on Wikipedia <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  </li>
                )}
                {d.socials?.website && (
                  <li>
                    <a href={d.socials.website} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      Official website
                    </a>
                  </li>
                )}
                {d.socials?.x && (
                  <li>
                    <a href={d.socials.x} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      X
                    </a>
                  </li>
                )}
                {d.socials?.instagram && (
                  <li>
                    <a href={d.socials.instagram} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      Instagram
                    </a>
                  </li>
                )}
              </ul>
            </SidePanel>
          )}

          <SidePanel id="upcoming-h" title="Upcoming sessions" tone="bg-grass">
            {nextSessions.length ? (
              <ul className="divide-y-2 divide-dashed divide-line text-sm">
                {nextSessions.map(({ m, s }) => {
                  const t = formatDateTime(s.startsAt);
                  return (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                      <Link href={`/races/${m.slug}`} className="min-w-0 truncate hover:underline">
                        {m.name} · {s.name}
                      </Link>
                      <span className="type-data shrink-0 text-ink-2">
                        {t.day} {t.time} UTC
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-ink-2">No upcoming sessions on the published calendar — the season is complete.</p>
            )}
          </SidePanel>
        </aside>
      </div>
    </article>
  );
}
