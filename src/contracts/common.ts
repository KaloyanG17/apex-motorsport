/**
 * SHARED CONTRACT — owned by Lead Architect. Do not change without coordination (see ARCHITECTURE.md §Contracts).
 * Cross-cutting primitives used by every workstream.
 */
import { z } from "zod";

export const CHAMPIONSHIPS = ["F1", "F2", "F3"] as const;
export const ChampionshipCodeSchema = z.enum(CHAMPIONSHIPS);
export type ChampionshipCode = z.infer<typeof ChampionshipCodeSchema>;

/** Where a value came from and how fresh it is. Every data-bearing DTO carries this. */
export interface Provenance {
  /** provider slug, e.g. "openf1", "jolpica", "fixture", "rss:autosport" */
  source: string;
  /** ISO timestamp the data was fetched/updated; null if unknown */
  updatedAt: string | null;
  /** true => clearly-labelled development fixture; UI MUST render <FixtureBadge/> */
  isFixture: boolean;
}

/** Standard API success envelope for all /api/* JSON routes. */
export interface ApiOk<T> {
  ok: true;
  data: T;
  meta?: {
    total?: number;
    nextCursor?: string | null;
    provenance?: Provenance;
  };
}

export const API_ERROR_CODES = [
  "BAD_REQUEST",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "UPSTREAM_UNAVAILABLE",
  "INTERNAL",
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiErr {
  ok: false;
  error: { code: ApiErrorCode; message: string; details?: unknown };
}

export type ApiResponse<T> = ApiOk<T> | ApiErr;

/** Cursor pagination input shared by list endpoints. */
export const PageInputSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});
export type PageInput = z.infer<typeof PageInputSchema>;

/** Minimal reference to an entity, used in tags/chips/search results. */
export interface EntityRef {
  kind: "driver" | "team" | "meeting" | "circuit" | "championship" | "article";
  id: string;
  slug: string;
  label: string;
  championship?: ChampionshipCode;
  /** hex team colour for contextual accents */
  color?: string;
  imageUrl?: string | null;
}
