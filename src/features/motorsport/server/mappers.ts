import "server-only";
import type { ChampionshipCode, Provenance } from "@/contracts/common";
import type {
  CircuitSummary,
  DriverSummary,
  MeetingSummary,
  ResultRow,
  SessionSummary,
  TeamSummary,
} from "@/contracts/motorsport";
import type { Prisma } from "@/generated/prisma/client";
import { latestEntry, resolveEntryAt } from "../lib/entries";

export const entryInclude = {
  teamEntry: { include: { team: true } },
  season: { include: { championship: true } },
} as const;
export type EntryRow = Prisma.DriverSeasonEntryGetPayload<{ include: typeof entryInclude }>;

export const meetingInclude = {
  circuit: true,
  season: { include: { championship: true } },
  sessions: { orderBy: { startsAt: "asc" } },
} as const;
export type MeetingRow = Prisma.MeetingGetPayload<{ include: typeof meetingInclude }>;

type ProvRow = { source: string | null; fetchedAt?: Date | null; isFixture?: boolean };

export function provenanceOf(row: ProvRow | null | undefined, fallbackSource = "jolpica"): Provenance {
  return {
    source: row?.source ?? fallbackSource,
    updatedAt: row?.fetchedAt ? row.fetchedAt.toISOString() : null,
    isFixture: Boolean(row?.isFixture) || row?.source === "fixture",
  };
}

/** Merge provenance of many rows: fixture if any is, latest timestamp, sources joined. */
export function mergeProvenance(rows: Provenance[], fallback: Provenance = { source: "jolpica", updatedAt: null, isFixture: false }): Provenance {
  if (!rows.length) return fallback;
  const sources = [...new Set(rows.map((r) => r.source))];
  const updated = rows.map((r) => r.updatedAt).filter((x): x is string => !!x).sort().at(-1) ?? null;
  return { source: sources.join(", "), updatedAt: updated, isFixture: rows.some((r) => r.isFixture) };
}

export function teamSummaryOf(
  team: { id: string; slug: string; name: string; logoUrl: string | null },
  entry: { entryName: string; primaryColor: string; secondaryColor: string | null } | null,
  championship: ChampionshipCode | null,
): TeamSummary {
  return {
    id: team.id,
    slug: team.slug,
    name: entry?.entryName ?? team.name,
    logoUrl: team.logoUrl,
    primaryColor: entry?.primaryColor ?? "#6B7482",
    secondaryColor: entry?.secondaryColor ?? null,
    championship,
  };
}

export function teamOfEntry(e: EntryRow): TeamSummary {
  return teamSummaryOf(e.teamEntry.team, e.teamEntry, e.season.championship.code);
}

type DriverRow = {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  code: string | null;
  nationality: string | null;
  imageUrl: string | null;
  source: string | null;
  fetchedAt: Date | null;
  isFixture: boolean;
};

/** Driver summary using the given entries (picks the latest stint of the latest season). */
export function driverSummaryOf(d: DriverRow, entries: EntryRow[]): DriverSummary {
  const maxYear = Math.max(-Infinity, ...entries.map((e) => e.season.year));
  const current = latestEntry(entries.filter((e) => e.season.year === maxYear));
  return {
    id: d.id,
    slug: d.slug,
    firstName: d.firstName,
    lastName: d.lastName,
    code: d.code,
    nationality: d.nationality,
    imageUrl: d.imageUrl,
    championship: current?.season.championship.code ?? null,
    carNumber: current?.carNumber ?? null,
    team: current ? teamOfEntry(current) : null,
    provenance: provenanceOf({ ...d, isFixture: d.isFixture || Boolean(current?.teamEntry.team.isFixture) }),
  };
}

export function circuitSummaryOf(c: MeetingRow["circuit"]): CircuitSummary {
  return { id: c.id, slug: c.slug, name: c.name, locality: c.locality, country: c.country, lengthKm: c.lengthKm, turns: c.turns };
}

export function sessionSummaryOf(s: MeetingRow["sessions"][number]): SessionSummary {
  return { id: s.id, type: s.type, name: s.name, startsAt: s.startsAt.toISOString(), endsAt: s.endsAt?.toISOString() ?? null, status: s.status };
}

export function meetingSummaryOf(m: MeetingRow): MeetingSummary {
  return {
    id: m.id,
    slug: m.slug,
    championship: m.season.championship.code,
    season: m.season.year,
    round: m.round,
    name: m.name,
    country: m.country,
    startDate: m.startDate.toISOString(),
    endDate: m.endDate.toISOString(),
    circuit: circuitSummaryOf(m.circuit),
    sessions: m.sessions.map(sessionSummaryOf),
    provenance: provenanceOf(m),
  };
}

export const resultInclude = {
  driver: true,
  session: { include: { meeting: { include: { season: true } } } },
} as const;
export type ResultDbRow = Prisma.SessionResultGetPayload<{ include: typeof resultInclude }>;

/** Map a result; team resolved from the driver's season entries at the session date. */
export function resultRowOf(r: ResultDbRow, entriesByDriver: Map<string, EntryRow[]>, withMeeting = false): ResultRow {
  const entries = (entriesByDriver.get(r.driverId) ?? []).filter((e) => e.seasonId === r.session.meeting.seasonId);
  const e = resolveEntryAt(entries, r.session.startsAt);
  return {
    position: r.position,
    driver: { id: r.driver.id, slug: r.driver.slug, firstName: r.driver.firstName, lastName: r.driver.lastName, code: r.driver.code },
    team: e ? { slug: e.teamEntry.team.slug, name: e.teamEntry.entryName, primaryColor: e.teamEntry.primaryColor } : null,
    status: r.status,
    points: r.points,
    gridPosition: r.gridPosition,
    laps: r.laps,
    timeMs: r.timeMs,
    gapMs: r.gapMs,
    bestLapMs: r.bestLapMs,
    sessionType: r.session.type,
    ...(withMeeting
      ? {
          meeting: {
            slug: r.session.meeting.slug,
            name: r.session.meeting.name,
            round: r.session.meeting.round,
            season: r.session.meeting.season.year,
          },
        }
      : {}),
  };
}

export function groupBy<T, K>(items: T[], key: (t: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const it of items) {
    const k = key(it);
    const arr = m.get(k);
    if (arr) arr.push(it);
    else m.set(k, [it]);
  }
  return m;
}
