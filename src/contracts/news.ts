/**
 * SHARED CONTRACT — News filter + article DTOs.
 * The NewsFilter is the single source of truth for: URL query params, API input, SavedFeed.filter JSON.
 */
import { z } from "zod";
import { ChampionshipCodeSchema, type EntityRef, type Provenance } from "./common";

export const NEWS_CATEGORIES = [
  "RACE_REPORT",
  "QUALIFYING",
  "TRANSFER",
  "TECHNICAL",
  "INTERVIEW",
  "ANALYSIS",
  "OFFICIAL",
  "REGULATIONS",
  "BUSINESS",
  "OTHER",
] as const;
export const NewsCategorySchema = z.enum(NEWS_CATEGORIES);
export type NewsCategory = z.infer<typeof NewsCategorySchema>;

export const SESSION_TYPES = [
  "PRACTICE_1",
  "PRACTICE_2",
  "PRACTICE_3",
  "SPRINT_QUALIFYING",
  "SPRINT",
  "QUALIFYING",
  "RACE",
] as const;
export const SessionTypeSchema = z.enum(SESSION_TYPES);

/** ANY = article matches at least one selected value (OR). ALL = must match every selected value (AND). */
export const MatchModeSchema = z.enum(["ANY", "ALL"]);
export type MatchMode = z.infer<typeof MatchModeSchema>;

/**
 * Filter semantics (MUST be implemented identically by the server query and documented in UI):
 *  - Within one category (drivers, teams, meetings, ...): OR by default; ALL if that category's mode = "ALL".
 *  - Across categories: AND.
 *  - exclude*: article is removed if associated with ANY excluded id.
 *  - Empty array => category not constrained.
 *  - Duplicates (duplicateOfId != null) are never returned.
 */
export const NewsFilterSchema = z.object({
  championships: z.array(ChampionshipCodeSchema).default([]),
  drivers: z.array(z.string()).default([]), // driver slugs
  driverMode: MatchModeSchema.default("ANY"),
  teams: z.array(z.string()).default([]), // team slugs
  teamMode: MatchModeSchema.default("ANY"),
  meetings: z.array(z.string()).default([]), // meeting slugs
  meetingMode: MatchModeSchema.default("ANY"),
  excludeDrivers: z.array(z.string()).default([]),
  excludeTeams: z.array(z.string()).default([]),
  excludeCategories: z.array(NewsCategorySchema).default([]),
  categories: z.array(NewsCategorySchema).default([]),
  publishers: z.array(z.string()).default([]), // NewsSource slugs
  sessionTypes: z.array(SessionTypeSchema).default([]),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  /** minimum association confidence 0..1 ("article relevance") */
  minRelevance: z.coerce.number().min(0).max(1).default(0),
  q: z.string().trim().max(200).optional(),
  sort: z.enum(["recent", "relevant"]).default("recent"),
});
export type NewsFilter = z.infer<typeof NewsFilterSchema>;
export type NewsFilterInput = z.input<typeof NewsFilterSchema>;

export interface ArticleTag extends EntityRef {
  /** association confidence 0..1 */
  confidence: number;
  isPrimary: boolean;
  method: "AUTO_ENTITY" | "MANUAL_VERIFIED" | "SOURCE_METADATA";
}

export interface ArticleCard {
  id: string;
  title: string;
  excerpt: string | null;
  url: string; // original publisher URL — always link out
  imageUrl: string | null;
  publisher: { slug: string; name: string; homepage: string };
  author: string | null;
  publishedAt: string;
  category: NewsCategory;
  isBreaking: boolean;
  isFeatured: boolean;
  championships: ("F1" | "F2" | "F3")[];
  tags: ArticleTag[];
  /** 0..1 score relative to the active filter (only meaningful when filters are set) */
  relevance: number | null;
  provenance: Provenance;
}

export interface NewsFeedPage {
  items: ArticleCard[];
  total: number;
  nextCursor: string | null;
  appliedFilter: NewsFilter;
}
