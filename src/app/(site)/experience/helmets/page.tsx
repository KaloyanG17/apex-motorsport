import type { Metadata } from "next";
import { Suspense } from "react";
import type { DriverSummary } from "@/contracts/motorsport";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/primitives";
import { cGetCurrentSeason, cGetStandings, cListDrivers, cListSeasons } from "@/features/motorsport/server/cached";
import { getHelmetSpecsForDrivers } from "@/features/three/server";
import { HelmetGallery } from "@/features/three/components/helmet-gallery";
import type { DriverSeasonStats } from "@/features/three/components/driver-overlay";
import { ChampionshipSeasonFilter, ExperienceHeader, PageFrame, one, parseChampionship, parseSeason, type SearchParams } from "../_components/shell";

export const metadata: Metadata = {
  title: "Helmet studio · 3D Experience",
  description: "Interactive representative racing helmets in team colours.",
};

export default function HelmetsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <PageFrame>
      <ExperienceHeader
        eyebrow="3D · Helmets"
        title="Helmet studio"
        intro="Choose a driver to inspect a racing helmet in their team's colours. Designs are generic and generated procedurally — they are not the drivers' real helmets."
      />
      <Suspense fallback={<GallerySkeleton />}>
        <HelmetsContent searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}

function GallerySkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Skeleton className="aspect-[4/3] w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

async function HelmetsContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const championship = parseChampionship(one(sp.c));
  let season = parseSeason(one(sp.season));
  let drivers: DriverSummary[] = [];
  let seasons: number[] = [];
  try {
    [seasons, season] = await Promise.all([cListSeasons(championship).catch(() => []), season ? Promise.resolve(season) : cGetCurrentSeason(championship)]);
    drivers = await cListDrivers(championship, season);
  } catch {
    return (
      <>
        <ChampionshipSeasonFilter basePath="/experience/helmets" championship={championship} season={season} seasons={seasons} />
        <ErrorState description="Driver data couldn't be loaded right now. Please try again shortly." />
      </>
    );
  }

  const stats: Record<string, DriverSeasonStats> = {};
  if (season) {
    try {
      const table = await cGetStandings(championship, season, "DRIVER");
      for (const r of table?.rows ?? []) {
        if (r.driver?.slug) stats[r.driver.slug] = { season, position: r.position, points: r.points, wins: r.wins };
      }
    } catch {
      /* standings are optional */
    }
  }
  const specs = await getHelmetSpecsForDrivers(drivers, season);

  return (
    <>
      <ChampionshipSeasonFilter basePath="/experience/helmets" championship={championship} season={season} seasons={seasons} />
      {drivers.length === 0 ? (
        <EmptyState
          title="No drivers yet"
          description={`There are no ${championship}${season ? ` ${season}` : ""} drivers in the database yet. Once the roster is synced, every driver gets a helmet here.`}
        />
      ) : (
        <HelmetGallery drivers={drivers} specs={specs} stats={stats} initialDriver={one(sp.driver)} initialCompare={one(sp.compare)} />
      )}
    </>
  );
}
