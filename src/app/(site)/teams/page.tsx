import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { EmptyState, FixtureBadge, ProvenanceNote } from "@/components/ui";
import { FilterBar } from "@/components/filters/filter-bar";
import { filterTeams } from "@/features/motorsport/lib/list-filters";
import { GridSkeleton, PageHeader } from "@/features/motorsport/components/page-header";
import { SeriesNav } from "@/features/motorsport/components/series-nav";
import { championshipFromParams, seasonFromParams, stringParam } from "@/features/motorsport/lib/params";
import { mergeProvenance } from "@/features/motorsport/server/mappers";
import { cGetCurrentSeason, cListDrivers, cListSeasons, cListTeams } from "@/features/motorsport/server/cached";

export const metadata: Metadata = {
  title: "Teams — F1, F2 & F3",
  description: "Every team on the Formula 1, Formula 2 and Formula 3 grids with their driver line-ups.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;

export default function TeamsPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="page-container pb-16">
      <PageHeader eyebrow="Constructors & entrants" title="Teams" />
      <Suspense fallback={<GridSkeleton count={6} className="h-40" />}>
        <TeamsIndex searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function TeamsIndex({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const championship = championshipFromParams(sp);
  const [seasons, current] = await Promise.all([cListSeasons(championship), cGetCurrentSeason(championship)]);
  const season = seasonFromParams(sp) ?? current;
  const [allTeams, drivers] = await Promise.all([cListTeams(championship, season), cListDrivers(championship, season)]);
  const q = stringParam(sp, "q") ?? "";
  const teams = filterTeams(allTeams, drivers, q);
  return (
    <>
      <SeriesNav basePath="/teams" championship={championship} seasons={seasons} season={season} />
      {allTeams.length ? (
        <>
          <FilterBar
            searchPlaceholder="Search a team or one of its drivers…"
            resultLabel={`${teams.length === allTeams.length ? allTeams.length : `${teams.length} of ${allTeams.length}`} teams · ${championship} ${season}`}
          />
          {teams.length === 0 && (
            <div className="mt-8">
              <EmptyState title="No teams match" description="Try another team or driver name." />
            </div>
          )}
          <ol className="tilt-grid mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {teams.map((t) => {
              const i = allTeams.indexOf(t);
              const lineup = drivers.filter((d) => d.team?.slug === t.slug);
              return (
                <li
                  key={t.id}
                  className="sticker sticker-hover team-bar-top group relative flex flex-col gap-4 overflow-hidden p-5 pt-6"
                  style={{ "--team": t.primaryColor } as CSSProperties}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="type-eyebrow">{championship === "F1" ? `P${i + 1} · ${season}` : `${championship} ${season}`}</p>
                      <h2 className="mt-1 font-display text-2xl leading-none text-ink-1 uppercase group-hover:text-accent">
                        <Link href={`/teams/${t.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                          {t.name}
                        </Link>
                      </h2>
                    </div>
                    {t.provenance.isFixture && <FixtureBadge className="relative z-10" />}
                  </div>
                  <ul className="mt-auto flex flex-col gap-1 text-sm text-ink-2">
                    {lineup.map((d) => (
                      <li key={d.id} className="flex items-center gap-2">
                        <span className="type-data w-6 text-right" style={{ color: t.primaryColor }}>
                          {d.carNumber ?? ""}
                        </span>
                        {d.firstName} <span className="font-semibold uppercase text-ink-1">{d.lastName}</span>
                      </li>
                    ))}
                  </ul>
                  <span aria-hidden className="flex h-3 w-full overflow-hidden rounded-full border-2 border-line-strong">
                    <span className="flex-1" style={{ backgroundColor: t.primaryColor }} />
                    {t.secondaryColor && <span className="w-1/4" style={{ backgroundColor: t.secondaryColor }} />}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="type-meta mt-3">{championship === "F1" ? "Ordered by constructors' championship position." : "Line-ups are development fixtures."}</p>
          <ProvenanceNote className="mt-2" provenance={mergeProvenance(allTeams.map((t) => t.provenance))} />
        </>
      ) : (
        <div className="mt-6">
          <EmptyState title="No teams synced" description={`No ${championship} ${season} entries are in the database yet.`} />
        </div>
      )}
    </>
  );
}
