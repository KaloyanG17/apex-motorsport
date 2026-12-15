/**
 * URL <-> NewsFilter serialiser (owned by Frontend Architecture; consumed by News + Backend saved feeds).
 *
 * URL format (shareable, stable):
 *   /news?c=F1,F2&drivers=george-russell,max-verstappen&driverMode=ALL&categories=TECHNICAL&sort=relevant
 *
 *  - Arrays are comma-joined, de-duplicated and sorted (championships in canonical F1,F2,F3 order), so two
 *    equivalent filters always produce byte-identical URLs.
 *  - Defaults are omitted (empty arrays, mode ANY, minRelevance 0, sort "recent", empty q).
 *  - `championships` is written as `c` — the same key as the global championship scope, so the nav scope
 *    switcher and the news championship filter are one and the same. `championships=` is accepted on parse.
 *  - Repeated keys (`?drivers=a&drivers=b`) are merged on parse.
 *  - Invalid values are dropped individually (never throw): unknown enum members, non-slug ids,
 *    out-of-range numbers, unparseable dates.
 *  - `from`/`to` accept full ISO datetimes, or `YYYY-MM-DD` (expanded to start / end of that UTC day).
 */
import { CHAMPIONSHIPS, type ChampionshipCode } from "@/contracts/common";
import {
  MatchModeSchema,
  NEWS_CATEGORIES,
  NewsFilterSchema,
  SESSION_TYPES,
  type MatchMode,
  type NewsFilter,
  type NewsFilterInput,
} from "@/contracts/news";

export type SearchParamsLike =
  | URLSearchParams
  | { get(name: string): string | null; getAll(name: string): string[] }
  | Record<string, string | string[] | undefined>;

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const Q_MAX = 200;

type ArrayKey =
  | "championships"
  | "drivers"
  | "teams"
  | "meetings"
  | "excludeDrivers"
  | "excludeTeams"
  | "excludeCategories"
  | "categories"
  | "publishers"
  | "sessionTypes";

/** URL key for each array field (only championships is renamed). */
const ARRAY_PARAM: Record<ArrayKey, string> = {
  championships: "c",
  drivers: "drivers",
  teams: "teams",
  meetings: "meetings",
  excludeDrivers: "excludeDrivers",
  excludeTeams: "excludeTeams",
  excludeCategories: "excludeCategories",
  categories: "categories",
  publishers: "publishers",
  sessionTypes: "sessionTypes",
};

/** Canonical emission order of URL keys. */
export const NEWS_FILTER_PARAM_KEYS = [
  "c",
  "drivers",
  "driverMode",
  "teams",
  "teamMode",
  "meetings",
  "meetingMode",
  "excludeDrivers",
  "excludeTeams",
  "categories",
  "excludeCategories",
  "publishers",
  "sessionTypes",
  "from",
  "to",
  "minRelevance",
  "q",
  "sort",
] as const;

const enumSet = <T extends string>(values: readonly T[]) => new Set<string>(values);
const CHAMP_SET = enumSet(CHAMPIONSHIPS);
const CATEGORY_SET = enumSet(NEWS_CATEGORIES);
const SESSION_SET = enumSet(SESSION_TYPES);

const VALIDATORS: Record<ArrayKey, (v: string) => boolean> = {
  championships: (v) => CHAMP_SET.has(v),
  drivers: (v) => SLUG_RE.test(v),
  teams: (v) => SLUG_RE.test(v),
  meetings: (v) => SLUG_RE.test(v),
  excludeDrivers: (v) => SLUG_RE.test(v),
  excludeTeams: (v) => SLUG_RE.test(v),
  excludeCategories: (v) => CATEGORY_SET.has(v),
  categories: (v) => CATEGORY_SET.has(v),
  publishers: (v) => SLUG_RE.test(v),
  sessionTypes: (v) => SESSION_SET.has(v),
};

/** Values are upper-cased for enum fields so `c=f1` and `categories=technical` are forgiven. */
const UPPERCASE_KEYS = new Set<ArrayKey>(["championships", "excludeCategories", "categories", "sessionTypes"]);

function readAll(params: SearchParamsLike, key: string): string[] {
  if (typeof (params as URLSearchParams).getAll === "function") {
    return (params as URLSearchParams).getAll(key);
  }
  const raw = (params as Record<string, string | string[] | undefined>)[key];
  if (raw == null) return [];
  return Array.isArray(raw) ? raw : [raw];
}

function readOne(params: SearchParamsLike, key: string): string | undefined {
  const all = readAll(params, key);
  return all.length ? all[all.length - 1] : undefined;
}

function cleanArray(key: ArrayKey, values: readonly unknown[]): string[] {
  const valid = VALIDATORS[key];
  const out = new Set<string>();
  for (const value of values) {
    if (typeof value !== "string") continue;
    let v = value.trim();
    if (!v) continue;
    v = UPPERCASE_KEYS.has(key) ? v.toUpperCase() : v.toLowerCase();
    if (valid(v)) out.add(v);
  }
  const arr = [...out];
  if (key === "championships") {
    return arr.sort((a, b) => CHAMPIONSHIPS.indexOf(a as ChampionshipCode) - CHAMPIONSHIPS.indexOf(b as ChampionshipCode));
  }
  return arr.sort();
}

function cleanMode(v: unknown): MatchMode {
  const r = MatchModeSchema.safeParse(typeof v === "string" ? v.toUpperCase() : v);
  return r.success ? r.data : "ANY";
}

function cleanDate(v: unknown, edge: "start" | "end"): string | undefined {
  if (typeof v !== "string" || !v.trim()) return undefined;
  const s = v.trim();
  if (DATE_ONLY_RE.test(s)) {
    const iso = `${s}T${edge === "start" ? "00:00:00.000" : "23:59:59.999"}Z`;
    return Number.isNaN(Date.parse(iso)) ? undefined : iso;
  }
  const r = NewsFilterSchema.shape.from.safeParse(s);
  return r.success && r.data && !Number.isNaN(Date.parse(r.data)) ? r.data : undefined;
}

function cleanRelevance(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 1) return 0;
  return Math.round(n * 100) / 100;
}

function cleanQ(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().replace(/\s+/g, " ").slice(0, Q_MAX).trim();
  return s || undefined;
}

/**
 * Normalise any loosely-typed filter (from a URL, a SavedFeed JSON column, or UI state) into a valid
 * NewsFilter. Never throws; invalid parts fall back to defaults.
 */
export function normalizeNewsFilter(input: NewsFilterInput | Record<string, unknown> | null | undefined): NewsFilter {
  const src = (input ?? {}) as Record<string, unknown>;
  const arr = (key: ArrayKey) => cleanArray(key, Array.isArray(src[key]) ? (src[key] as unknown[]) : []);
  const from = cleanDate(src.from, "start");
  const to = cleanDate(src.to, "end");
  const q = cleanQ(src.q);
  return NewsFilterSchema.parse({
    championships: arr("championships"),
    drivers: arr("drivers"),
    driverMode: cleanMode(src.driverMode),
    teams: arr("teams"),
    teamMode: cleanMode(src.teamMode),
    meetings: arr("meetings"),
    meetingMode: cleanMode(src.meetingMode),
    excludeDrivers: arr("excludeDrivers"),
    excludeTeams: arr("excludeTeams"),
    excludeCategories: arr("excludeCategories"),
    categories: arr("categories"),
    publishers: arr("publishers"),
    sessionTypes: arr("sessionTypes"),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    minRelevance: cleanRelevance(src.minRelevance),
    ...(q ? { q } : {}),
    sort: src.sort === "relevant" ? "relevant" : "recent",
  });
}

/** Parse URL search params (URLSearchParams, ReadonlyURLSearchParams or Next's awaited `searchParams`). */
export function parseNewsFilter(searchParams: SearchParamsLike | null | undefined): NewsFilter {
  if (!searchParams) return normalizeNewsFilter({});
  const raw: Record<string, unknown> = {};
  for (const key of Object.keys(ARRAY_PARAM) as ArrayKey[]) {
    const names = key === "championships" ? ["c", "championships"] : [ARRAY_PARAM[key]];
    raw[key] = names.flatMap((n) => readAll(searchParams, n)).flatMap((v) => v.split(","));
  }
  for (const key of ["driverMode", "teamMode", "meetingMode", "from", "to", "minRelevance", "q", "sort"] as const) {
    raw[key] = readOne(searchParams, key);
  }
  return normalizeNewsFilter(raw);
}

/** Serialise to URLSearchParams with defaults omitted and stable key/value ordering. */
export function serializeNewsFilter(filter: NewsFilterInput | NewsFilter): URLSearchParams {
  const f = normalizeNewsFilter(filter);
  const entries = new Map<string, string>();
  for (const key of Object.keys(ARRAY_PARAM) as ArrayKey[]) {
    if (f[key].length) entries.set(ARRAY_PARAM[key], f[key].join(","));
  }
  if (f.driverMode !== "ANY") entries.set("driverMode", f.driverMode);
  if (f.teamMode !== "ANY") entries.set("teamMode", f.teamMode);
  if (f.meetingMode !== "ANY") entries.set("meetingMode", f.meetingMode);
  if (f.from) entries.set("from", f.from);
  if (f.to) entries.set("to", f.to);
  if (f.minRelevance > 0) entries.set("minRelevance", String(f.minRelevance));
  if (f.q) entries.set("q", f.q);
  if (f.sort !== "recent") entries.set("sort", f.sort);

  const params = new URLSearchParams();
  for (const key of NEWS_FILTER_PARAM_KEYS) {
    const v = entries.get(key);
    if (v !== undefined) params.set(key, v);
  }
  return params;
}

/**
 * Human-friendly query string (commas left unescaped) — `""` when the filter is all defaults,
 * otherwise `"?c=F1&drivers=a,b"`. Use for <Link href>, share buttons and SavedFeed links.
 */
export function newsFilterToQuery(filter: NewsFilterInput | NewsFilter): string {
  const s = prettyQuery(serializeNewsFilter(filter));
  return s ? `?${s}` : "";
}

/** `newsFilterHref("/news", filter)` → "/news?c=F1&drivers=…" */
export function newsFilterHref(pathname: string, filter: NewsFilterInput | NewsFilter): string {
  return `${pathname}${newsFilterToQuery(filter)}`;
}

/** URLSearchParams#toString() but with literal commas, which are legal in query strings and far more readable. */
export function prettyQuery(params: URLSearchParams): string {
  return params.toString().replace(/%2C/gi, ",");
}

/** True when the filter constrains nothing (equivalent to the unfiltered feed). */
export function isDefaultNewsFilter(filter: NewsFilterInput | NewsFilter): boolean {
  return serializeNewsFilter(filter).toString() === "";
}
