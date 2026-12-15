import type { NewsFilter } from "@/contracts/news";

/** Values equal to the NewsFilterSchema defaults are omitted to keep shared URLs short. */
const DEFAULTS: Partial<Record<keyof NewsFilter, string>> = {
  driverMode: "ANY",
  teamMode: "ANY",
  meetingMode: "ANY",
  minRelevance: "0",
  sort: "recent",
};

/**
 * Serialises a NewsFilter to `/news?…`: arrays as comma-joined lists, scalars as strings,
 * empty arrays/undefined/defaults omitted. Mirrors the URL contract in ARCHITECTURE §5.
 */
export function newsFilterToSearchParams(filter: Partial<NewsFilter>): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(filter) as [keyof NewsFilter, unknown][]) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length) sp.set(key, value.join(","));
      continue;
    }
    const str = String(value);
    if (DEFAULTS[key] === str) continue;
    sp.set(key, str);
  }
  return sp;
}

export function feedHref(filter: Partial<NewsFilter>): string {
  const qs = newsFilterToSearchParams(filter).toString();
  return qs ? `/news?${qs}` : "/news";
}

/** Short human summary of a filter for list rows, e.g. "F1 · 2 drivers · 1 team · Technical". */
export function describeFilter(f: NewsFilter): string {
  const parts: string[] = [];
  if (f.championships.length) parts.push(f.championships.join("/"));
  const n = (count: number, one: string, many: string) => (count ? `${count} ${count === 1 ? one : many}` : null);
  for (const p of [
    n(f.drivers.length, "driver", "drivers"),
    n(f.teams.length, "team", "teams"),
    n(f.meetings.length, "event", "events"),
    n(f.publishers.length, "publisher", "publishers"),
    n(f.categories.length, "category", "categories"),
    n(f.excludeDrivers.length + f.excludeTeams.length + f.excludeCategories.length, "exclusion", "exclusions"),
  ])
    if (p) parts.push(p);
  if (f.q) parts.push(`“${f.q}”`);
  return parts.length ? parts.join(" · ") : "All news";
}
