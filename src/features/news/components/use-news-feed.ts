"use client";

import { useInfiniteQuery, type InfiniteData } from "@tanstack/react-query";
import type { NewsFeedPage, NewsFilter } from "@/contracts/news";
import { fetchApi } from "@/components/providers/fetch-json";
import { newsFilterToQuery } from "@/lib/url-state/news-filter";
import { NEWS_PAGE_SIZE } from "../lib/types";


/**
 * Infinite news feed backed by GET /api/news. The server-rendered first page is used as initialData
 * when it belongs to the same filter, so the first paint needs no client fetch.
 */
export function useNewsFeed(filter: NewsFilter, initial: { key: string; page: NewsFeedPage } | null) {
  const key = newsFilterToQuery(filter);
  return useInfiniteQuery<NewsFeedPage, Error, InfiniteData<NewsFeedPage, string | null>, readonly unknown[], string | null>({
    queryKey: ["news", "feed", key],
    initialPageParam: null,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams(key);
      params.set("limit", String(NEWS_PAGE_SIZE));
      if (pageParam) params.set("cursor", pageParam);
      const r = await fetchApi<NewsFeedPage>(`/api/news?${params.toString()}`, { signal });
      if (r.kind !== "ok") throw new Error(r.kind === "error" ? r.message : "News feed unavailable");
      return r.data;
    },
    getNextPageParam: (last) => last.nextCursor,
    initialData: initial && initial.key === key ? { pages: [initial.page], pageParams: [null] } : undefined,
    // Keep showing the previous result while a new filter loads (no layout jump).
    placeholderData: (prev) => prev,
    staleTime: 60_000,
  });
}
