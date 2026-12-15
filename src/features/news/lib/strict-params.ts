/**
 * STRICT URLSearchParams → NewsFilter for the public API (invalid values ⇒ ZodError ⇒ 400).
 * Same keys as the shared lenient serialiser (src/lib/url-state/news-filter.ts): arrays comma-joined or
 * repeated, championships as `c` (or `championships`). Pages keep the lenient parser.
 */
import { NewsFilterSchema, type NewsFilter } from "@/contracts/news";

const ARRAY_KEYS = [
  "drivers",
  "teams",
  "meetings",
  "excludeDrivers",
  "excludeTeams",
  "excludeCategories",
  "categories",
  "publishers",
  "sessionTypes",
] as const;
const SCALAR_KEYS = ["driverMode", "teamMode", "meetingMode", "from", "to", "minRelevance", "q", "sort"] as const;

export function parseNewsFilterStrict(sp: URLSearchParams): NewsFilter {
  const list = (...names: string[]) =>
    names
      .flatMap((n) => sp.getAll(n))
      .flatMap((v) => v.split(","))
      .map((v) => v.trim())
      .filter(Boolean);
  const raw: Record<string, unknown> = { championships: [...new Set(list("c", "championships"))] };
  for (const k of ARRAY_KEYS) raw[k] = [...new Set(list(k))];
  for (const k of SCALAR_KEYS) {
    const v = sp.get(k);
    if (v !== null && v !== "") raw[k] = v;
  }
  return NewsFilterSchema.parse(raw);
}
