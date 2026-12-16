/**
 * Pure, URL-driven filters for the Drivers / Teams / Races index pages.
 * Params are plain strings from `searchParams`; anything invalid is ignored (pages stay lenient).
 */
import type { DriverSummary, MeetingSummary, TeamSummary } from "@/contracts/motorsport";
import { weekendPhase } from "./calendar";
import { nationalityLabel } from "./nationality";

type SP = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";

/** lower-case, accent-free text for forgiving matching ("Pérez" ~ "perez"). */
export function fold(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Every whitespace-separated query term must appear somewhere in the haystack. */
export function matchesQuery(q: string, ...fields: (string | number | null | undefined)[]): boolean {
  const terms = fold(q).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = fold(fields.filter((f) => f != null && f !== "").join(" "));
  return terms.every((t) => hay.includes(t));
}

/* ───────── Drivers ───────── */

export const DRIVER_SORTS = ["standings", "name", "number"] as const;
export type DriverSort = (typeof DRIVER_SORTS)[number];

export interface DriverFilters {
  q: string;
  team: string;
  nat: string;
  sort: DriverSort;
}

export function parseDriverFilters(sp: SP): DriverFilters {
  const sort = first(sp.sort) as DriverSort;
  return {
    q: first(sp.q).slice(0, 60),
    team: first(sp.team).slice(0, 80),
    nat: first(sp.nat).slice(0, 60),
    sort: DRIVER_SORTS.includes(sort) ? sort : "standings",
  };
}

export function filterDrivers(drivers: DriverSummary[], f: DriverFilters): DriverSummary[] {
  const out = drivers.filter(
    (d) =>
      (!f.team || d.team?.slug === f.team) &&
      (!f.nat || d.nationality === f.nat) &&
      matchesQuery(f.q, d.firstName, d.lastName, d.code, d.carNumber, d.team?.name, d.nationality, nationalityLabel(d.nationality)),
  );
  if (f.sort === "name") return [...out].sort((a, b) => fold(a.lastName).localeCompare(fold(b.lastName)) || fold(a.firstName).localeCompare(fold(b.firstName)));
  if (f.sort === "number") return [...out].sort((a, b) => (a.carNumber ?? 999) - (b.carNumber ?? 999));
  return out; // provider order (championship position for F1)
}

/** Facet options derived from the unfiltered list, with counts. */
export function driverFacets(drivers: DriverSummary[]) {
  const teams = new Map<string, { value: string; label: string; count: number }>();
  const nats = new Map<string, { value: string; label: string; count: number }>();
  for (const d of drivers) {
    if (d.team) {
      const t = teams.get(d.team.slug) ?? { value: d.team.slug, label: d.team.name, count: 0 };
      t.count++;
      teams.set(d.team.slug, t);
    }
    if (d.nationality) {
      const n = nats.get(d.nationality) ?? { value: d.nationality, label: nationalityLabel(d.nationality) ?? d.nationality, count: 0 };
      n.count++;
      nats.set(d.nationality, n);
    }
  }
  const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label);
  return { teams: [...teams.values()].sort(byLabel), nationalities: [...nats.values()].sort(byLabel) };
}

/* ───────── Teams ───────── */

export function filterTeams<T extends Pick<TeamSummary, "slug" | "name">>(teams: T[], drivers: DriverSummary[], q: string): T[] {
  if (!q.trim()) return teams;
  return teams.filter((t) => {
    const lineup = drivers.filter((d) => d.team?.slug === t.slug).flatMap((d) => [d.firstName, d.lastName, d.code]);
    return matchesQuery(q, t.name, ...lineup);
  });
}

/* ───────── Races ───────── */

export const RACE_STATUSES = ["all", "upcoming", "completed"] as const;
export type RaceStatus = (typeof RACE_STATUSES)[number];

export interface RaceFilters {
  q: string;
  status: RaceStatus;
}

export function parseRaceFilters(sp: SP): RaceFilters {
  const status = first(sp.status) as RaceStatus;
  return { q: first(sp.q).slice(0, 60), status: RACE_STATUSES.includes(status) ? status : "all" };
}

export function filterMeetings(meetings: MeetingSummary[], now: Date, f: RaceFilters): MeetingSummary[] {
  return meetings.filter((m) => {
    if (f.status !== "all") {
      const done = weekendPhase(m, now) === "COMPLETED";
      if (f.status === "completed" ? !done : done) return false;
    }
    return matchesQuery(f.q, m.name, m.country, m.circuit.name, m.circuit.locality, m.circuit.country, `round ${m.round}`, `r${m.round}`);
  });
}
