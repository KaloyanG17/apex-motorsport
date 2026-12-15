import "server-only";
import { z } from "zod";
import { cached } from "@/server/cache";
import { db } from "@/server/db";
import { logger } from "@/server/logger";
import { iso, of1, TTL, type OF1Session } from "../providers/openf1";
import { circuitKeyFor, circuitRef, normKey, OPENF1_CIRCUITS } from "../lib/circuits";
import { buildGeometry } from "../lib/layout-geometry";
import { pickFastestLap } from "../lib/normalise";
import type { CircuitLayout } from "../lib/types";
import { sessionsAtCircuit } from "./sessions";

export const LAYOUT_SOURCE = "openf1-location-derived";

const Frac = z.number().min(0).max(1);
export const CircuitLayoutSchema = z.object({
  circuitSlug: z.string(),
  name: z.string(),
  points: z.array(z.tuple([z.number(), z.number(), z.number()])).min(10),
  sectors: z.array(z.object({ index: z.union([z.literal(1), z.literal(2), z.literal(3)]), startFraction: Frac, endFraction: Frac })),
  corners: z.array(z.object({ number: z.number().int(), fraction: Frac, label: z.string().optional() })),
  drsZones: z.array(z.object({ startFraction: Frac, endFraction: Frac })),
  source: z.string(),
  authenticity: z.enum(["OFFICIAL", "REPRESENTATIVE"]),
  transform: z.object({ cx: z.number(), cy: z.number(), cz: z.number(), scale: z.number().positive() }).optional(),
});

/** Stored in CircuitAsset.layout: the layout plus derivation metadata (extra keys ignored by consumers). */
interface StoredLayout extends CircuitLayout {
  derivedFrom?: { sessionKey: number; sessionName: string; year: number; driverNumber: number; lap: number; circuitKey: number };
}

const SESSION_PREFERENCE = ["Qualifying", "Sprint Qualifying", "Sprint Shootout", "Race", "Sprint"];

/**
 * Derive a layout for an OpenF1 circuit from the most recent finished session there.
 * Prefers qualifying (clean push laps, DRS open on the straights in ≤2025), then race, then anything.
 * Costs ~3 provider requests per candidate session (laps, location, car_data).
 */
export async function deriveLayout(
  circuitKey: number,
  meta: { circuitSlug: string; name: string },
  now = new Date(),
): Promise<StoredLayout | null> {
  const year = now.getUTCFullYear();
  const sessions = (await sessionsAtCircuit(circuitKey, [year, year - 1, year - 2])).filter((s) => Date.parse(s.date_end) < now.getTime());
  if (!sessions.length) return null;
  // newest meeting first; within it, preferred session types first
  const newestMeeting = sessions[0].meeting_key;
  const rank = (s: OF1Session) => {
    const i = SESSION_PREFERENCE.indexOf(s.session_name);
    return i < 0 ? SESSION_PREFERENCE.length : i;
  };
  const candidates = [
    ...sessions.filter((s) => s.meeting_key === newestMeeting).sort((a, b) => rank(a) - rank(b)),
    ...sessions.filter((s) => s.meeting_key !== newestMeeting),
  ].slice(0, 4);

  for (const s of candidates) {
    try {
      const laps = await of1.laps({ session_key: s.session_key }, { ttl: TTL.historical });
      const full = laps.filter((l) => l.duration_sector_1 != null && l.duration_sector_2 != null && l.duration_sector_3 != null);
      const lap = pickFastestLap(full.length ? full : laps);
      if (!lap?.date_start || lap.lap_duration == null) continue;
      const start = Date.parse(lap.date_start);
      const end = start + lap.lap_duration * 1000;
      const window = { session_key: s.session_key, driver_number: lap.driver_number, "date>=": iso(start), "date<=": iso(end) };
      const [loc, car] = await Promise.all([of1.location(window, { ttl: TTL.historical }), of1.carData(window, { ttl: TTL.historical })]);
      const geo = buildGeometry({
        points: loc.map((p) => ({ ts: Date.parse(p.date), x: p.x, y: p.y, z: p.z })),
        drs: car.map((c) => ({ ts: Date.parse(c.date), drs: c.drs })),
        lapStartTs: start,
        lapDurationMs: lap.lap_duration * 1000,
        sectorMs: [
          lap.duration_sector_1 != null ? lap.duration_sector_1 * 1000 : null,
          lap.duration_sector_2 != null ? lap.duration_sector_2 * 1000 : null,
          lap.duration_sector_3 != null ? lap.duration_sector_3 * 1000 : null,
        ],
      });
      if (!geo) continue;
      return {
        circuitSlug: meta.circuitSlug,
        name: meta.name,
        ...geo,
        source: LAYOUT_SOURCE,
        authenticity: "REPRESENTATIVE",
        derivedFrom: { sessionKey: s.session_key, sessionName: s.session_name, year: s.year, driverNumber: lap.driver_number, lap: lap.lap_number, circuitKey },
      };
    } catch (e) {
      logger.warn("live: layout derivation failed for session", { circuitKey, session: s.session_key, err: String(e) });
    }
  }
  return null;
}

async function storedLayout(circuitId: string, slug: string, name: string): Promise<CircuitLayout | null> {
  const asset = await db.circuitAsset.findFirst({
    where: { circuitId },
    orderBy: [{ validFrom: { sort: "desc", nulls: "last" } }],
  });
  if (!asset) return null;
  const parsed = CircuitLayoutSchema.safeParse({
    ...(asset.layout as object),
    circuitSlug: slug,
    name,
    source: asset.source ?? LAYOUT_SOURCE,
    authenticity: asset.authenticity,
  });
  if (!parsed.success) {
    logger.warn("live: invalid stored circuit layout", { circuitId, issues: parsed.error.issues.slice(0, 3) });
    return null;
  }
  return parsed.data;
}

export async function persistLayout(circuitId: string, layout: StoredLayout): Promise<void> {
  const validFrom = layout.derivedFrom?.year ?? null;
  const existing = await db.circuitAsset.findFirst({ where: { circuitId, source: LAYOUT_SOURCE } });
  const data = { layout: layout as unknown as object, source: LAYOUT_SOURCE, authenticity: "REPRESENTATIVE" as const, validFrom };
  if (existing) await db.circuitAsset.update({ where: { id: existing.id }, data });
  else await db.circuitAsset.create({ data: { circuitId, ...data } });
}

function strip(l: StoredLayout): CircuitLayout {
  return {
    circuitSlug: l.circuitSlug,
    name: l.name,
    points: l.points,
    sectors: l.sectors,
    corners: l.corners,
    drsZones: l.drsZones,
    source: l.source,
    authenticity: l.authenticity,
    ...(l.transform ? { transform: l.transform } : {}),
  };
}

/**
 * DB first (CircuitAsset). Otherwise derive from OpenF1 on demand (cached 24 h) and persist when the
 * Circuit row exists. Slugs not in the DB still resolve through the OpenF1 alias table.
 */
export async function getCircuitLayoutImpl(circuitSlug: string): Promise<CircuitLayout | null> {
  let circuit: { id: string; slug: string; name: string; locality: string | null } | null = null;
  try {
    circuit = await db.circuit.findUnique({ where: { slug: circuitSlug }, select: { id: true, slug: true, name: true, locality: true } });
    if (circuit) {
      const stored = await storedLayout(circuit.id, circuit.slug, circuit.name);
      if (stored) return stored;
    }
  } catch (e) {
    logger.warn("live: circuit lookup failed", { circuitSlug, err: String(e) });
  }

  const circuitKey = circuit ? circuitKeyFor(circuit) : circuitKeyFor({ slug: circuitSlug });
  if (circuitKey == null) return null;
  const name = circuit?.name ?? circuitRef(circuitKey)?.shortName ?? circuitSlug;

  const derived = await cached(`live:layout:${circuitKey}`, 24 * 3600, async () => (await deriveLayout(circuitKey, { circuitSlug, name })) ?? null);
  if (!derived) return null;
  if (circuit) {
    persistLayout(circuit.id, { ...derived, circuitSlug: circuit.slug, name: circuit.name }).catch((e) =>
      logger.warn("live: persisting layout failed", { circuitSlug, err: String(e) }),
    );
  }
  return strip({ ...derived, circuitSlug, name });
}

export interface PrebuildReport {
  openf1Circuits: number;
  built: { circuitKey: number; shortName: string; circuitSlug: string | null; stored: boolean; points: number; corners: number; drsZones: number; from: string }[];
  failed: { circuitKey: number; shortName: string; reason: string }[];
  unmatchedDbCircuits: string[];
}

/**
 * Prebuild layouts for every OpenF1 circuit used in the given seasons. Stores into CircuitAsset when the
 * DB Circuit row (owned by the Motorsport agent) can be matched; otherwise reports it as not stored.
 */
export async function prebuildLayouts(opts: { years: number[]; force?: boolean; log?: (m: string) => void }): Promise<PrebuildReport> {
  const log = opts.log ?? (() => undefined);
  const keys = new Map<number, string>();
  for (const y of opts.years) {
    const sessions = await sessionsAtCircuitYear(y);
    for (const s of sessions) keys.set(s.circuit_key, s.circuit_short_name);
  }
  const dbCircuits = await db.circuit.findMany({ select: { id: true, slug: true, name: true, locality: true } }).catch(() => []);
  const dbByKey = new Map<number, (typeof dbCircuits)[number]>();
  const unmatched: string[] = [];
  for (const c of dbCircuits) {
    const k = circuitKeyFor(c);
    if (k == null) unmatched.push(c.slug);
    else if (!dbByKey.has(k)) dbByKey.set(k, c);
  }

  const report: PrebuildReport = { openf1Circuits: keys.size, built: [], failed: [], unmatchedDbCircuits: unmatched };
  for (const [circuitKey, shortName] of keys) {
    const c = dbByKey.get(circuitKey) ?? null;
    if (c && !opts.force) {
      const existing = await db.circuitAsset.findFirst({ where: { circuitId: c.id, source: LAYOUT_SOURCE }, select: { id: true, layout: true } });
      if (existing) {
        const pts = (existing.layout as { points?: unknown[] })?.points?.length ?? 0;
        report.built.push({ circuitKey, shortName, circuitSlug: c.slug, stored: true, points: pts, corners: -1, drsZones: -1, from: "existing" });
        log(`= ${shortName} (${c.slug}) already stored`);
        continue;
      }
    }
    const slug = c?.slug ?? normKey(circuitRef(circuitKey)?.aliases[0] ?? shortName);
    log(`… deriving ${shortName} (circuit_key ${circuitKey})`);
    const layout = await deriveLayout(circuitKey, { circuitSlug: slug, name: c?.name ?? shortName }).catch((e) => {
      report.failed.push({ circuitKey, shortName, reason: String(e) });
      return null;
    });
    if (!layout) {
      if (!report.failed.some((f) => f.circuitKey === circuitKey)) report.failed.push({ circuitKey, shortName, reason: "no usable location data" });
      log(`✗ ${shortName}: no layout`);
      continue;
    }
    if (c) await persistLayout(c.id, layout);
    const from = layout.derivedFrom ? `${layout.derivedFrom.year} ${layout.derivedFrom.sessionName} #${layout.derivedFrom.driverNumber} L${layout.derivedFrom.lap}` : "";
    report.built.push({ circuitKey, shortName, circuitSlug: c?.slug ?? null, stored: Boolean(c), points: layout.points.length, corners: layout.corners.length, drsZones: layout.drsZones.length, from });
    log(`✓ ${shortName}: ${layout.points.length} pts, ${layout.corners.length} corners, ${layout.drsZones.length} DRS, sectors ${layout.sectors.length} — ${from}${c ? ` → stored for ${c.slug}` : " (no DB circuit — not stored)"}`);
  }
  return report;
}

async function sessionsAtCircuitYear(year: number) {
  return of1.sessions({ year }, { ttl: TTL.catalogue });
}

export { OPENF1_CIRCUITS };
