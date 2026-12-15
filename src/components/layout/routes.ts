/**
 * Canonical in-app hrefs for entities, in ONE place so routes can change without hunting call sites.
 * Route owners: drivers/teams/races/championships → Motorsport agent; news → News agent.
 */
import type { ChampionshipCode, EntityRef } from "@/contracts/common";
import type { ArticleCard } from "@/contracts/news";

export const driverHref = (slug: string) => `/drivers/${encodeURIComponent(slug)}`;
export const teamHref = (slug: string) => `/teams/${encodeURIComponent(slug)}`;
export const meetingHref = (slug: string) => `/races/${encodeURIComponent(slug)}`;
/** No dedicated circuit route yet — the races index filtered by circuit (requested from Motorsport agent). */
export const circuitHref = (slug: string) => `/races?circuit=${encodeURIComponent(slug)}`;
export const championshipHref = (code: ChampionshipCode) => `/championships?c=${code}`;

/** Articles always link out to the publisher (headline + excerpt + attribution policy). */
/** In-app article page (carries attribution + prominent link-out to the publisher). */
export const articleHref = (a: Pick<ArticleCard, "id">) => `/news/${encodeURIComponent(a.id)}`;

export function entityHref(ref: Pick<EntityRef, "kind" | "slug" | "championship" | "id">): string | null {
  switch (ref.kind) {
    case "driver":
      return driverHref(ref.slug);
    case "team":
      return teamHref(ref.slug);
    case "meeting":
      return meetingHref(ref.slug);
    case "circuit":
      return circuitHref(ref.slug);
    case "championship":
      return ref.championship ? championshipHref(ref.championship) : "/championships";
    default:
      return null;
  }
}
