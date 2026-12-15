/**
 * Slug scheme (stable, human readable, never derived from mutable data after creation):
 *  - Driver:  slugify("<givenName> <familyName>")            → max-verstappen, andrea-kimi-antonelli, nico-hulkenberg
 *             collision with a different person → "<slug>-<birthYear>" (then "-2", "-3"…)
 *  - Team:    F1 → Jolpica constructorId with "_"→"-"         → red-bull, aston-martin, rb, toro-rosso
 *             F2/F3 fixtures → "<f2|f3>-<team-name>"         → f2-prema-racing (same brand races in both series)
 *  - Circuit: Jolpica circuitId with "_"→"-"                  → albert-park, yas-marina, red-bull-ring
 *  - Meeting: "<champ>-<year>-<event-name>"                   → f1-2025-las-vegas-grand-prix, f2-2026-monaco
 *             duplicate name in the same season → "-r<round>" suffix
 * Once a row exists its slug is never rewritten (URLs stay stable); identity is resolved via ExternalRef.
 */
import type { ChampionshipCode } from "@/contracts/common";

export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ø/gi, "o")
    .replace(/ł/gi, "l")
    .replace(/ß/g, "ss")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function driverSlug(givenName: string, familyName: string): string {
  return slugify(`${givenName} ${familyName}`);
}

export function idToSlug(externalId: string): string {
  return slugify(externalId.replace(/_/g, "-"));
}

export function fixtureTeamSlug(championship: ChampionshipCode, name: string): string {
  return `${championship.toLowerCase()}-${slugify(name)}`;
}

export function meetingSlug(championship: ChampionshipCode, year: number, name: string): string {
  return `${championship.toLowerCase()}-${year}-${slugify(name)}`;
}

/** Returns `base` if free, else base-<hint>, else base-2, base-3 … (hint e.g. birth year or round). */
export function uniqueSlug(base: string, taken: (s: string) => boolean, hint?: string | number | null): string {
  if (!taken(base)) return base;
  if (hint != null && hint !== "") {
    const withHint = `${base}-${hint}`;
    if (!taken(withHint)) return withHint;
  }
  for (let i = 2; i < 1000; i++) {
    const s = `${base}-${i}`;
    if (!taken(s)) return s;
  }
  throw new Error(`could not allocate slug for ${base}`);
}
