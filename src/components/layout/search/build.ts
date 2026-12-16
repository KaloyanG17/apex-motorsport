/**
 * Pure result shaping for global search (used by /api/search and the /search page). Unit-tested.
 */
import { CHAMPIONSHIPS, type ChampionshipCode, type EntityRef } from "@/contracts/common";
import type { ArticleCard } from "@/contracts/news";
import { articleHref, championshipHref, entityHref } from "../routes";
import { SEARCH_GROUP_LABEL, SEARCH_GROUPS, type SearchGroup, type SearchGroupKey, type SearchHit } from "./types";

const CHAMPIONSHIP_INFO: Record<ChampionshipCode, { name: string; aliases: string[] }> = {
  F1: { name: "Formula 1 World Championship", aliases: ["f1", "formula 1", "formula one", "world championship", "grand prix"] },
  F2: { name: "FIA Formula 2 Championship", aliases: ["f2", "formula 2", "formula two", "fia f2"] },
  F3: { name: "FIA Formula 3 Championship", aliases: ["f3", "formula 3", "formula three", "fia f3"] },
};

export function normalizeQuery(q: string): string {
  return q.normalize("NFKC").trim().replace(/\s+/g, " ").slice(0, 100);
}

/** Static championship matches — no data source needed. */
export function matchChampionships(q: string): SearchHit[] {
  const needle = q.toLowerCase();
  if (needle.length < 2) return [];
  return CHAMPIONSHIPS.filter((code) => {
    const info = CHAMPIONSHIP_INFO[code];
    return (
      info.name.toLowerCase().includes(needle) ||
      info.aliases.some((a) => a.startsWith(needle) || needle.startsWith(a))
    );
  }).map((code) => ({
    id: `championship:${code}`,
    group: "championships",
    label: CHAMPIONSHIP_INFO[code].name,
    sublabel: "Standings, calendar & results",
    href: championshipHref(code),
    external: false,
    championship: code,
    color: null,
    imageUrl: null,
    date: null,
  }));
}

const KIND_TO_GROUP: Partial<Record<EntityRef["kind"], SearchGroupKey>> = {
  driver: "drivers",
  team: "teams",
  meeting: "races",
  circuit: "circuits",
  championship: "championships",
};

const KIND_SUBLABEL: Partial<Record<EntityRef["kind"], string>> = {
  driver: "Driver",
  team: "Team",
  meeting: "Race weekend",
  circuit: "Circuit",
};

export function entityToHit(ref: EntityRef): SearchHit | null {
  const group = KIND_TO_GROUP[ref.kind];
  const href = entityHref(ref);
  if (!group || !href) return null;
  return {
    id: `${ref.kind}:${ref.id}`,
    group,
    label: ref.label,
    sublabel: [ref.championship, KIND_SUBLABEL[ref.kind]].filter(Boolean).join(" · ") || null,
    href,
    external: false,
    championship: ref.championship ?? null,
    color: ref.color ?? null,
    imageUrl: ref.imageUrl ?? null,
    date: null,
  };
}

export function articleToHit(a: ArticleCard): SearchHit {
  return {
    id: `article:${a.id}`,
    group: "news",
    label: a.title,
    sublabel: a.publisher.name,
    href: articleHref(a),
    external: false, // internal article page (it links on to the publisher)
    championship: a.championships[0] ?? null,
    color: null,
    imageUrl: a.imageUrl,
    date: a.publishedAt,
  };
}

/** Group hits in canonical order, cap each group, drop empty groups, dedupe by id. */
export function groupHits(hits: SearchHit[], perGroup: number): SearchGroup[] {
  const seen = new Set<string>();
  const by = new Map<SearchGroupKey, SearchHit[]>();
  for (const h of hits) {
    if (seen.has(h.id)) continue;
    seen.add(h.id);
    const list = by.get(h.group) ?? [];
    if (list.length < perGroup) list.push(h);
    by.set(h.group, list);
  }
  return SEARCH_GROUPS.filter((k) => by.get(k)?.length).map((k) => ({
    key: k,
    label: SEARCH_GROUP_LABEL[k],
    items: by.get(k)!,
  }));
}
