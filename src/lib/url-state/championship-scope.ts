/**
 * Global championship scope ("which series am I looking at?") ↔ the `?c=` query param.
 * Pure helpers — shared by the Zustand store, nav links, server pages and the news filter (which also writes `c`).
 *
 *   no `c`        → all championships (F1, F2, F3)
 *   `c=F1,F3`     → F1 + F3 (canonical order, deduped, case-insensitive, invalid codes dropped)
 */
import { CHAMPIONSHIPS, type ChampionshipCode } from "@/contracts/common";

export const SCOPE_PARAM = "c";
export const ALL_CHAMPIONSHIPS: readonly ChampionshipCode[] = CHAMPIONSHIPS;

export function normalizeScope(codes: readonly unknown[] | null | undefined): ChampionshipCode[] {
  const set = new Set<string>();
  for (const c of codes ?? []) if (typeof c === "string") set.add(c.trim().toUpperCase());
  const out = CHAMPIONSHIPS.filter((c) => set.has(c));
  return out.length ? out : [...CHAMPIONSHIPS];
}

/** Parse a raw `c` value (or Next `searchParams.c`, which may be an array). Empty / invalid → all. */
export function parseScope(value: string | string[] | null | undefined): ChampionshipCode[] {
  if (value == null) return [...CHAMPIONSHIPS];
  const parts = (Array.isArray(value) ? value : [value]).flatMap((v) => v.split(","));
  return normalizeScope(parts);
}

export function isAllScope(scope: readonly ChampionshipCode[]): boolean {
  return CHAMPIONSHIPS.every((c) => scope.includes(c));
}

/** `null` means "omit the param" (all championships). */
export function serializeScope(scope: readonly ChampionshipCode[]): string | null {
  const n = normalizeScope(scope);
  return isAllScope(n) ? null : n.join(",");
}

export function sameScope(a: readonly ChampionshipCode[], b: readonly ChampionshipCode[]): boolean {
  return normalizeScope(a).join(",") === normalizeScope(b).join(",");
}

/**
 * Return `href` with its `c` param set to `scope` (or removed for "all"); other params are preserved.
 * Works for relative hrefs ("/news?drivers=x#top").
 */
export function withScope(href: string, scope: readonly ChampionshipCode[]): string {
  const hashIdx = href.indexOf("#");
  const hash = hashIdx >= 0 ? href.slice(hashIdx) : "";
  const noHash = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
  const qIdx = noHash.indexOf("?");
  const path = qIdx >= 0 ? noHash.slice(0, qIdx) : noHash;
  const rest = new URLSearchParams(qIdx >= 0 ? noHash.slice(qIdx + 1) : "");
  rest.delete(SCOPE_PARAM);
  const value = serializeScope(scope);
  // `c` first so scoped URLs read consistently: /news?c=F1&drivers=…
  const params = new URLSearchParams(value ? [[SCOPE_PARAM, value]] : []);
  rest.forEach((v, k) => params.append(k, v));
  const qs = params.toString().replace(/%2C/gi, ",");
  return `${path}${qs ? `?${qs}` : ""}${hash}`;
}
