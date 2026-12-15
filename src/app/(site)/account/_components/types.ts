/** Client-safe mirrors of the /api/me DTOs (src/server/users). Keep in sync with the report's API shapes. */
import type { ChampionshipCode } from "@/contracts/common";
import type { NewsFilter } from "@/contracts/news";

export interface PreferencesView {
  championships: ChampionshipCode[];
  notifyBreakingNews: boolean;
  notifySessionStart: boolean;
  notifyFollowedNews: boolean;
  updatedAt: string | null;
}

export interface FeedView {
  id: string;
  name: string;
  filter: NewsFilter;
  createdAt: string;
  updatedAt: string;
}

export type EntityKindView = "DRIVER" | "TEAM" | "CIRCUIT" | "MEETING" | "SESSION" | "SEASON" | "CHAMPIONSHIP";

export interface FollowView {
  id: string;
  entityKind: EntityKindView;
  entityId: string;
  entity: { slug: string | null; label: string; championship: ChampionshipCode | null } | null;
  createdAt: string;
}

export interface BookmarkView {
  articleId: string;
  createdAt: string;
  article: {
    id: string;
    title: string;
    url: string;
    imageUrl: string | null;
    publishedAt: string;
    publisher: { slug: string; name: string };
    isFixture: boolean;
  };
}
