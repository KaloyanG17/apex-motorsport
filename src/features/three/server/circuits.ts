import "server-only";
import { db } from "@/server/db";
import { logger } from "@/server/logger";

export interface StoredLayoutCircuit {
  slug: string;
  name: string;
  country: string | null;
  source: string | null;
  validFrom: number | null;
}

/** Circuits that already have a stored CircuitAsset layout (read-only; layouts are written by the Live feature). */
export async function listCircuitsWithLayouts(): Promise<StoredLayoutCircuit[]> {
  try {
    const rows = await db.circuit.findMany({
      where: { assets: { some: {} } },
      orderBy: { name: "asc" },
      select: { slug: true, name: true, country: true, assets: { take: 1, orderBy: { validFrom: { sort: "desc", nulls: "last" } }, select: { source: true, validFrom: true } } },
    });
    return rows.map((r) => ({ slug: r.slug, name: r.name, country: r.country, source: r.assets[0]?.source ?? null, validFrom: r.assets[0]?.validFrom ?? null }));
  } catch (e) {
    logger.warn("three: listCircuitsWithLayouts failed", { err: String(e) });
    return [];
  }
}
