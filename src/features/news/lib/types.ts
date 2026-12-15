/** Client-safe DTOs owned by the news feature (supersets of the shared contracts). */
import type { ChampionshipCode } from "@/contracts/common";
import type { ArticleCard, NewsCategory } from "@/contracts/news";

export interface ArticleDetail extends ArticleCard {
  related: ArticleCard[];
  /** other publishers' copies of the same story (cross-source near-duplicates) */
  alsoReportedBy: { id: string; title: string; url: string; publisher: { slug: string; name: string } }[];
  /** set when this article is itself a duplicate of an earlier report */
  duplicateOf: { id: string; title: string } | null;
}

export interface FacetDriver {
  slug: string;
  label: string;
  firstName: string;
  lastName: string;
  imageUrl: string | null;
  color: string | null;
  teamName: string | null;
  championship: ChampionshipCode | null;
  count: number;
}

export interface FacetTeam {
  slug: string;
  label: string;
  logoUrl: string | null;
  color: string | null;
  championship: ChampionshipCode | null;
  count: number;
}

export interface FacetMeeting {
  slug: string;
  label: string;
  season: number;
  round: number;
  championship: ChampionshipCode;
  circuit: string | null;
  location: string | null;
  startDate: string;
  count: number;
}

export interface FacetPublisher {
  slug: string;
  name: string;
  homepage: string;
  count: number;
  lastFetchedAt: string | null;
  healthy: boolean;
}

export interface NewsFacets {
  drivers: FacetDriver[];
  teams: FacetTeam[];
  meetings: FacetMeeting[];
  publishers: FacetPublisher[];
  championships: { code: ChampionshipCode; count: number }[];
  categories: { category: NewsCategory; count: number }[];
  totalArticles: number;
  lastIngestedAt: string | null;
}

export const CATEGORY_LABELS: Record<NewsCategory, string> = {
  RACE_REPORT: "Race report",
  QUALIFYING: "Qualifying",
  TRANSFER: "Transfers & contracts",
  TECHNICAL: "Technical",
  INTERVIEW: "Interview",
  ANALYSIS: "Analysis",
  OFFICIAL: "Official",
  REGULATIONS: "Regulations",
  BUSINESS: "Business",
  OTHER: "Other",
};

export const SESSION_LABELS: Record<string, string> = {
  PRACTICE_1: "FP1",
  PRACTICE_2: "FP2",
  PRACTICE_3: "FP3",
  SPRINT_QUALIFYING: "Sprint quali",
  SPRINT: "Sprint",
  QUALIFYING: "Qualifying",
  RACE: "Race",
};

/** Feed page size shared by the server-rendered first page and the client infinite query. */
export const NEWS_PAGE_SIZE = 24;
