import { cacheLife, cacheTag } from "next/cache";
import type { ChampionshipCode } from "@/contracts/common";
import type { DriverSummary, TeamSummary } from "@/contracts/motorsport";
import { SectionHeader } from "@/components/ui";
import { CarShowcase, CircuitScene, HelmetShowcase } from "@/features/three";

/*
 * Slots for the Three.js feature's showcases (each is a next/dynamic ssr:false wrapper exported from
 * "@/features/three"). Specs/layouts are loaded defensively: if a helper fails or returns null the slot
 * renders nothing, never a dead control. Render these inside <Suspense>.
 */

async function helmetSpec(slug: string, year?: number) {
  "use cache";
  cacheLife("hours");
  cacheTag("motorsport");
  try {
    return await (await import("@/features/three/server/specs")).getHelmetSpec(slug, year);
  } catch {
    return null;
  }
}

async function carSpec(slug: string, year?: number, championship?: ChampionshipCode) {
  "use cache";
  cacheLife("hours");
  cacheTag("motorsport");
  try {
    return await (await import("@/features/three/server/specs")).getCarSpec(slug, year, championship);
  } catch {
    return null;
  }
}

async function circuitLayout(circuitSlug: string) {
  "use cache";
  cacheLife("days");
  try {
    return await (await import("@/features/live/server")).getCircuitLayout(circuitSlug);
  } catch {
    return null;
  }
}

export async function DriverHelmetSlot({
  driver,
  season,
  stats,
}: {
  driver: DriverSummary;
  season?: number;
  stats?: { season: number; position: number | null; points: number | null; wins: number | null } | null;
}) {
  const spec = await helmetSpec(driver.slug, season);
  if (!spec) return null;
  return (
    <section id="showcase" aria-labelledby="showcase-h">
      <SectionHeader eyebrow="3D" title={<span id="showcase-h">Helmet</span>} />
      <HelmetShowcase driver={driver} spec={spec} stats={stats ?? null} className="aspect-[16/10] w-full" />
    </section>
  );
}

export async function TeamCarSlot({ team, season, championship }: { team: TeamSummary; season?: number; championship: ChampionshipCode }) {
  const spec = await carSpec(team.slug, season, championship);
  if (!spec) return null;
  return (
    <section id="showcase" aria-labelledby="showcase-h">
      <SectionHeader eyebrow="3D" title={<span id="showcase-h">Car</span>} />
      <CarShowcase team={team} spec={spec} championship={championship} className="aspect-[16/10] w-full" />
    </section>
  );
}

export async function CircuitSlot({ circuitSlug, circuitName }: { circuitSlug: string; circuitName: string }) {
  const layout = await circuitLayout(circuitSlug);
  if (!layout) return null;
  return (
    <section id="circuit-3d" aria-labelledby="circuit3d-h">
      <SectionHeader eyebrow="3D layout" title={<span id="circuit3d-h">{circuitName}</span>} />
      <CircuitScene layout={layout} className="aspect-[16/10] w-full" />
    </section>
  );
}
