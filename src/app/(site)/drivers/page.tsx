import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState, ProvenanceNote } from "@/components/ui";
import { DriverCard } from "@/features/motorsport/components/driver-card";
import { GridSkeleton, PageHeader } from "@/features/motorsport/components/page-header";
import { SeriesNav } from "@/features/motorsport/components/series-nav";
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
  const drivers = await cListDrivers(championship, season);
  return (
    <>
      <SeriesNav basePath="/drivers" championship={championship} seasons={seasons} season={season} />
      {drivers.length ? (
        <>
          <p className="type-meta mt-4">
            {championship} · {season} season · {drivers.length} drivers
            {championship === "F1" ? " · ordered by championship position" : ""}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {drivers.map((d) => (
              <DriverCard key={d.id} driver={d} />
            ))}
          </div>
          <ProvenanceNote className="mt-6" provenance={mergeProvenance(drivers.map((d) => d.provenance))} />
        </>
      ) : (
        <div className="mt-6">
          <EmptyState title="No drivers synced" description={`No ${championship} ${season} entry list is in the database yet.`} />
        </div>
      )}
    </>
  );
}
