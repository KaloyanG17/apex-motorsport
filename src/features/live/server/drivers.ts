import "server-only";
import { cached } from "@/server/cache";
import { db } from "@/server/db";
import { logger } from "@/server/logger";

/**
 * driver_number → internal Driver.slug for one F1 season. Reads ONLY reference data owned by the
 * Motorsport Data agent (no second sync). Resolution order, all defensive (empty DB ⇒ empty map):
 *  1. DriverSeasonEntry.carNumber for that season (ties broken by matching Driver.code to the OpenF1 acronym)
 *  2. ExternalRef(provider "openf1", entityKind DRIVER, externalId = driver number as string)
 *  3. Driver.code === OpenF1 name_acronym among drivers with an entry that season
 */
export async function resolveDriverSlugs(
  year: number,
  drivers: { driverNumber: number; acronym: string | null }[],
): Promise<Map<number, string>> {
  if (!drivers.length) return new Map();
  const key = `live:slugs:${year}:${drivers.map((d) => `${d.driverNumber}${d.acronym ?? ""}`).sort().join(",")}`;
  try {
    const pairs = await cached(key, 600, () => resolveUncached(year, drivers));
    return new Map(pairs);
  } catch (e) {
    logger.warn("live: driver slug resolution failed", { err: String(e) });
    return new Map();
  }
}

async function resolveUncached(year: number, drivers: { driverNumber: number; acronym: string | null }[]): Promise<[number, string][]> {
  const out = new Map<number, string>();
  const numbers = drivers.map((d) => d.driverNumber);
  const acronymOf = new Map(drivers.map((d) => [d.driverNumber, d.acronym?.toUpperCase() ?? null]));

  const entries = await db.driverSeasonEntry.findMany({
    where: { carNumber: { in: numbers }, season: { year, championship: { code: "F1" } } },
    select: { carNumber: true, driver: { select: { slug: true, code: true } } },
  });
  for (const n of numbers) {
    const cands = entries.filter((e) => e.carNumber === n);
    const pick = cands.find((c) => c.driver.code?.toUpperCase() === acronymOf.get(n)) ?? (cands.length === 1 ? cands[0] : null);
    if (pick) out.set(n, pick.driver.slug);
  }

  const missing = numbers.filter((n) => !out.has(n));
  if (missing.length) {
    const refs = await db.externalRef.findMany({
      where: { provider: "openf1", entityKind: "DRIVER", externalId: { in: missing.map(String) } },
      select: { externalId: true, entityId: true },
    });
    if (refs.length) {
      const ds = await db.driver.findMany({ where: { id: { in: refs.map((r) => r.entityId) } }, select: { id: true, slug: true } });
      const slugById = new Map(ds.map((d) => [d.id, d.slug]));
      for (const r of refs) {
        const slug = slugById.get(r.entityId);
        if (slug) out.set(Number(r.externalId), slug);
      }
    }
  }

  const stillMissing = numbers.filter((n) => !out.has(n) && acronymOf.get(n));
  if (stillMissing.length) {
    const codes = stillMissing.map((n) => acronymOf.get(n)!) ;
    const ds = await db.driver.findMany({
      where: { code: { in: codes }, seasonEntries: { some: { season: { year, championship: { code: "F1" } } } } },
      select: { slug: true, code: true },
    });
    for (const n of stillMissing) {
      const hits = ds.filter((d) => d.code?.toUpperCase() === acronymOf.get(n));
      if (hits.length === 1) out.set(n, hits[0].slug);
    }
  }
  return [...out.entries()];
}

/** Reverse lookup for getDriverSessionSnapshot: slug → candidate car numbers (newest season first) + code. */
export async function driverIdentity(slug: string): Promise<{ numbers: number[]; code: string | null } | null> {
  try {
    const d = await db.driver.findUnique({
      where: { slug },
      select: {
        id: true,
        code: true,
        seasonEntries: { select: { carNumber: true, season: { select: { year: true } } }, orderBy: { season: { year: "desc" } } },
      },
    });
    if (!d) return null;
    const numbers = d.seasonEntries.map((e) => e.carNumber).filter((n): n is number => n != null);
    if (!numbers.length) {
      const refs = await db.externalRef.findMany({ where: { provider: "openf1", entityKind: "DRIVER", entityId: d.id }, select: { externalId: true } });
      for (const r of refs) if (/^\d+$/.test(r.externalId)) numbers.push(Number(r.externalId));
    }
    return { numbers: [...new Set(numbers)], code: d.code };
  } catch (e) {
    logger.warn("live: driver identity lookup failed", { slug, err: String(e) });
    return null;
  }
}
