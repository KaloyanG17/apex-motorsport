/** OpenF1 query-string builder (pure). */
export type Query = Record<string, string | number | boolean | null | undefined>;

/**
 * Builds `?session_key=1&date>=…&lap_number<3`. OpenF1 puts the comparison operator in the KEY, so a key
 * ending in `>`, `<`, `>=` or `<=` is joined to its value directly (no extra "="). Values are URI-encoded
 * (so `+00:00` offsets survive); keys are left raw.
 */
export function buildQuery(q: Query): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(q)) {
    if (v == null) continue;
    const sep = /[<>]=?$/.test(k) ? "" : "=";
    parts.push(`${k}${sep}${encodeURIComponent(String(v))}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}
