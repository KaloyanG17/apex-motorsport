import "server-only";
import { db } from "@/server/db";
import { logger } from "@/server/logger";
import type { ChampionshipCode } from "@/contracts/common";
import type { DriverSummary, TeamSummary } from "@/contracts/motorsport";
import { deriveCarSpec, deriveHelmetSpec, mergeCarLivery, mergeHelmetLivery, type CarSpec, type HelmetSpec } from "../lib/livery";

type AssetRow = {
  seasonYear: number;
  label: string;
  modelUrl: string | null;
  liverySpec: unknown;
  authenticity: "OFFICIAL" | "REPRESENTATIVE";
  credit: string | null;
  licence: string | null;
};

function applyAsset<T extends HelmetSpec | CarSpec>(base: T, asset: AssetRow, merge: (b: T, json: unknown) => T): T {
  const merged = merge(base, asset.liverySpec);
  // OFFICIAL only counts with an actual model file; otherwise it is still a procedural representative render.
  const official = asset.authenticity === "OFFICIAL" && !!asset.modelUrl;
  return {
    ...merged,
    authenticity: official ? "OFFICIAL" : "REPRESENTATIVE",
    modelUrl: official ? asset.modelUrl : null,
    label: asset.label,
    credit: asset.credit,
    licence: asset.licence,
    seasonYear: asset.seasonYear,
    origin: "asset",
  };
}

/**
 * Helmet spec for a driver: HelmetAsset for `year` (or the latest) if present, else a representative
 * design derived from the driver's team colours + number/code. Null when the driver doesn't exist.
 */
export async function getHelmetSpec(driverSlug: string, year?: number): Promise<HelmetSpec | null> {
  try {
    const driver = await db.driver.findUnique({
      where: { slug: driverSlug },
      select: {
        id: true,
        code: true,
        seasonEntries: {
          where: year ? { season: { year } } : undefined,
          orderBy: { season: { year: "desc" } },
          take: 1,
          select: { carNumber: true, season: { select: { year: true, championship: { select: { code: true } } } }, teamEntry: { select: { primaryColor: true, secondaryColor: true } } },
        },
      },
    });
    if (!driver) return null;
    const entry = driver.seasonEntries[0];
    const base = deriveHelmetSpec({
      primaryColor: entry?.teamEntry.primaryColor,
      secondaryColor: entry?.teamEntry.secondaryColor,
      number: entry?.carNumber ?? null,
      code: driver.code,
      seasonYear: entry?.season.year ?? year ?? null,
    });
    const asset = await db.helmetAsset.findFirst({
      where: { driverId: driver.id, ...(year ? { seasonYear: year } : {}) },
      orderBy: [{ seasonYear: "desc" }, { authenticity: "asc" }],
    });
    return asset ? applyAsset(base, asset, mergeHelmetLivery) : base;
  } catch (e) {
    logger.warn("three: getHelmetSpec failed", { driverSlug, err: String(e) });
    return null;
  }
}

/** Car spec for a team: CarAsset for `year`/championship (or latest) if present, else derived from TeamSeasonEntry colours. */
export async function getCarSpec(teamSlug: string, year?: number, championship?: ChampionshipCode): Promise<CarSpec | null> {
  try {
    const team = await db.team.findUnique({
      where: { slug: teamSlug },
      select: {
        id: true,
        seasonEntries: {
          where: {
            ...(year ? { season: { year } } : {}),
            ...(championship ? { season: { ...(year ? { year } : {}), championship: { code: championship } } } : {}),
          },
          orderBy: { season: { year: "desc" } },
          take: 1,
          select: { primaryColor: true, secondaryColor: true, season: { select: { year: true, championship: { select: { code: true } } } } },
        },
      },
    });
    if (!team) return null;
    const entry = team.seasonEntries[0];
    const champ = championship ?? entry?.season.championship.code ?? "F1";
    const base = deriveCarSpec({
      primaryColor: entry?.primaryColor,
      secondaryColor: entry?.secondaryColor,
      championship: champ,
      seasonYear: entry?.season.year ?? year ?? null,
    });
    const asset = await db.carAsset.findFirst({
      where: { teamId: team.id, championship: champ, ...(year ? { seasonYear: year } : {}) },
      orderBy: [{ seasonYear: "desc" }, { authenticity: "asc" }],
    });
    return asset ? applyAsset(base, asset, mergeCarLivery) : base;
  } catch (e) {
    logger.warn("three: getCarSpec failed", { teamSlug, err: String(e) });
    return null;
  }
}

/** Batched helmet specs for a list of drivers (one asset query). Keys are driver slugs. */
export async function getHelmetSpecsForDrivers(drivers: DriverSummary[], year?: number): Promise<Record<string, HelmetSpec>> {
  const out: Record<string, HelmetSpec> = {};
  for (const d of drivers) {
    out[d.slug] = deriveHelmetSpec({
      primaryColor: d.team?.primaryColor,
      secondaryColor: d.team?.secondaryColor,
      number: d.carNumber,
      code: d.code,
      championship: d.championship,
      seasonYear: year ?? null,
    });
  }
  try {
    const assets = await db.helmetAsset.findMany({
      where: { driver: { slug: { in: drivers.map((d) => d.slug) } }, ...(year ? { seasonYear: year } : {}) },
      orderBy: [{ seasonYear: "desc" }, { authenticity: "asc" }],
      include: { driver: { select: { slug: true } } },
    });
    const seen = new Set<string>();
    for (const a of assets) {
      if (seen.has(a.driver.slug) || !out[a.driver.slug]) continue;
      seen.add(a.driver.slug);
      out[a.driver.slug] = applyAsset(out[a.driver.slug], a, mergeHelmetLivery);
    }
  } catch (e) {
    logger.warn("three: helmet assets lookup failed", { err: String(e) });
  }
  return out;
}

/** Batched car specs for teams in one championship/season. Keys are team slugs. */
export async function getCarSpecsForTeams(teams: TeamSummary[], championship: ChampionshipCode, year?: number): Promise<Record<string, CarSpec>> {
  const out: Record<string, CarSpec> = {};
  for (const t of teams) {
    out[t.slug] = deriveCarSpec({ primaryColor: t.primaryColor, secondaryColor: t.secondaryColor, championship, seasonYear: year ?? null });
  }
  try {
    const assets = await db.carAsset.findMany({
      where: { team: { slug: { in: teams.map((t) => t.slug) } }, championship, ...(year ? { seasonYear: year } : {}) },
      orderBy: [{ seasonYear: "desc" }, { authenticity: "asc" }],
      include: { team: { select: { slug: true } } },
    });
    const seen = new Set<string>();
    for (const a of assets) {
      if (seen.has(a.team.slug) || !out[a.team.slug]) continue;
      seen.add(a.team.slug);
      out[a.team.slug] = applyAsset(out[a.team.slug], a, mergeCarLivery);
    }
  } catch (e) {
    logger.warn("three: car assets lookup failed", { err: String(e) });
  }
  return out;
}
