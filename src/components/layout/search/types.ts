/**
 * Global search response — `GET /api/search?q=&limit=` returns `ApiOk<SearchResponse>`.
 * Plain types only: safe to import from server and client.
 */
import type { ChampionshipCode } from "@/contracts/common";

export const SEARCH_GROUPS = ["drivers", "teams", "races", "circuits", "championships", "news"] as const;
export type SearchGroupKey = (typeof SEARCH_GROUPS)[number];

export const SEARCH_GROUP_LABEL: Record<SearchGroupKey, string> = {
  drivers: "Drivers",
  teams: "Teams",
  races: "Races",
  circuits: "Circuits",
  championships: "Championships",
  news: "News",
};

export interface SearchHit {
  id: string;
  group: SearchGroupKey;
  label: string;
  /** secondary line: team, publisher + date, circuit location… */
  sublabel: string | null;
  href: string;
  /** true when href leaves the site (publisher article) */
  external: boolean;
  championship: ChampionshipCode | null;
  color: string | null;
  imageUrl: string | null;
  /** ISO date for news hits */
  date: string | null;
}

export interface SearchGroup {
  key: SearchGroupKey;
  label: string;
  items: SearchHit[];
}

export interface SearchResponse {
  q: string;
  groups: SearchGroup[];
  total: number;
  /** upstream sources that failed — the other source still returned results */
  degraded: ("entities" | "news")[];
}

export const SEARCH_MIN_CHARS = 2;
