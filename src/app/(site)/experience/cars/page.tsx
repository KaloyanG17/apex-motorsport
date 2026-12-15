import type { Metadata } from "next";
import { Suspense } from "react";
import type { TeamSummary } from "@/contracts/motorsport";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/primitives";
import { cGetCurrentSeason, cListSeasons, cListTeams } from "@/features/motorsport/server/cached";
import { getCarSpecsForTeams } from "@/features/three/server";
import { CarGallery } from "@/features/three/components/car-gallery";
import { ChampionshipSeasonFilter, ExperienceHeader, PageFrame, one, parseChampionship, parseSeason, type SearchParams } from "../_components/shell";

export const metadata: Metadata = {
  title: "Car studio · 3D Experience",
  description: "Interactive representative open-wheel cars in team colours.",
};

export default function CarsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <PageFrame>
      <ExperienceHeader
        eyebrow="3D · Cars"
        title="Car studio"
        intro="Select a championship, season and team to inspect a modern open-wheel car in that team's colours. The model is a generic representative silhouette, not the team's real car."
      />
      <Suspense fallback={<Skeleton className="aspect-[16/9] w-full" />}>
        <CarsContent searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}

async function CarsContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const championship = parseChampionship(one(sp.c));
  let season = parseSeason(one(sp.season));
  let seasons: number[] = [];
  let teams: TeamSummary[] = [];
  try {
    [seasons, season] = await Promise.all([cListSeasons(championship).catch(() => []), season ? Promise.resolve(season) : cGetCurrentSeason(championship)]);
    teams = await cListTeams(championship, season);
  } catch {
    return (
      <>
        <ChampionshipSeasonFilter basePath="/experience/cars" championship={championship} season={season} seasons={seasons} />
        <ErrorState description="Team data couldn't be loaded right now. Please try again shortly." />
      </>
    );
  }
  const specs = await getCarSpecsForTeams(teams, championship, season);
  return (
    <>
      <ChampionshipSeasonFilter basePath="/experience/cars" championship={championship} season={season} seasons={seasons} />
      {teams.length === 0 ? (
        <EmptyState title="No teams yet" description={`There are no ${championship}${season ? ` ${season}` : ""} teams in the database yet.`} />
      ) : (
        <CarGallery teams={teams} specs={specs} championship={championship} initialTeam={one(sp.team)} initialCompare={one(sp.compare)} />
      )}
    </>
  );
}
