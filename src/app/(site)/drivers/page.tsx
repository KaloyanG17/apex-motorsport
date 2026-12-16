import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState, ProvenanceNote } from "@/components/ui";
import { FilterBar } from "@/components/filters/filter-bar";
import { DriverCard } from "@/features/motorsport/components/driver-card";
import { GridSkeleton, PageHeader } from "@/features/motorsport/components/page-header";
import { SeriesNav } from "@/features/motorsport/components/series-nav";
import { driverFacets, filterDrivers, parseDriverFilters } from "@/features/motorsport/lib/list-filters";
import { championshipFromParams, seasonFromParams } from "@/features/motorsport/lib/params";
import { mergeProvenance } from "@/features/motorsport/server/mappers";
import { cGetCurrentSeason, cListDrivers, cListSeasons } from "@/features/motorsport/server/cached";

export const metadata: Metadata = {
  title: "Drivers — F1, F2 & F3",
  description: "Every driver on the Formula 1, Formula 2 and Formula 3 grids: numbers, teams and nationalities.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;

export default function DriversPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="page-container pb-16">
      <PageHeader eyebrow="The grid" title="Drivers" />
      <Suspense fallback={<GridSkeleton />}>
        <DriversIndex searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DriversIndex({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const championship = championshipFromParams(sp);
  const [seasons, current] = await Promise.all([cListSeasons(championship), cGetCurrentSeason(championship)]);
  const season = seasonFromParams(sp) ?? current;
  const all = await cListDrivers(championship, season);
  const filters = parseDriverFilters(sp);
  const drivers = filterDrivers(all, filters);
  const facets = driverFacets(all);
  return (
    <>
      <SeriesNav basePath="/drivers" championship={championship} seasons={seasons} season={season} />
      {all.length ? (
        <>
          <FilterBar
            searchPlaceholder="Search name, code, number or team…"
            resultLabel={`${drivers.length === all.length ? all.length : `${drivers.length} of ${all.length}`} drivers · ${championship} ${season}`}
            controls={[
              { kind: "select", param: "team", label: "Team", allLabel: "All teams", options: facets.teams },
              { kind: "select", param: "nat", label: "Nationality", allLabel: "All nationalities", options: facets.nationalities },
              {
                kind: "pills",
                param: "sort",
                label: "Sort by",
                defaultValue: "standings",
                options: [
                  { value: "standings", label: championship === "F1" ? "Standings" : "Default" },
                  { value: "name", label: "A–Z" },
                  { value: "number", label: "No." },
                ],
              },
            ]}
          />
          {drivers.length ? (
            <div className="tilt-grid mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {drivers.map((d) => (
                <DriverCard key={d.id} driver={d} />
              ))}
            </div>
          ) : (
            <div className="mt-8">
              <EmptyState title="No drivers match" description="Try a different name, or clear a filter." />
            </div>
          )}
          <ProvenanceNote className="mt-6" provenance={mergeProvenance(all.map((d) => d.provenance))} />
        </>
      ) : (
        <div className="mt-6">
          <EmptyState title="No drivers synced" description={`No ${championship} ${season} entry list is in the database yet.`} />
        </div>
      )}
    </>
  );
}
