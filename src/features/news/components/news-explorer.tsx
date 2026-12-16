"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { NewsFeedPage, NewsFilter } from "@/contracts/news";
import { Button, EmptyState, ErrorState, SegmentedControl, Sheet, Skeleton, Spinner } from "@/components/ui";
import { isDefaultNewsFilter, newsFilterHref, newsFilterToQuery, normalizeNewsFilter } from "@/lib/url-state/news-filter";
import { cn } from "@/lib/utils";
import type { NewsFacets } from "../lib/types";
import { ActiveFilters } from "./active-filters";
import { ArticleCard } from "./article-card";
import { FilterPanel } from "./filter-panel";
import { PickBoard } from "./pick-board";
import { useNewsFeed } from "./use-news-feed";

const DESKTOP = "(min-width: 1024px)";
function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}

function activeCount(f: NewsFilter): number {
  return (
    f.championships.length +
    f.drivers.length +
    f.teams.length +
    f.meetings.length +
    f.excludeDrivers.length +
    f.excludeTeams.length +
    f.categories.length +
    f.excludeCategories.length +
    f.publishers.length +
    f.sessionTypes.length +
    (f.from ? 1 : 0) +
    (f.to ? 1 : 0) +
    (f.minRelevance > 0 ? 1 : 0)
  );
}

const nf = new Intl.NumberFormat("en-GB");

/**
 * Interactive news feed: filter state lives in the URL (shareable). Changes are written with
 * `window.history.replaceState`, which Next.js integrates with its router (no reload, no server
 * round-trip); results come from TanStack `useInfiniteQuery` → GET /api/news.
 */
export function NewsExplorer({ initialFilter, initialPage, facets }: { initialFilter: NewsFilter; initialPage: NewsFeedPage; facets: NewsFacets }) {
  const [filter, setFilterState] = useState<NewsFilter>(initialFilter);
  const [initial] = useState(() => ({ key: newsFilterToQuery(initialFilter), page: initialPage }));
  const [panelOpen, setPanelOpen] = useState(() => activeCount(initialFilter) > 0);
  const [q, setQ] = useState(initialFilter.q ?? "");
  const isDesktop = useIsDesktop();

  const setFilter = useCallback((next: NewsFilter) => {
    const normalised = normalizeNewsFilter(next);
    setFilterState(normalised);
    window.history.replaceState(window.history.state, "", newsFilterHref(window.location.pathname, normalised));
  }, []);
  const patch = useCallback((p: Partial<NewsFilter>) => setFilter({ ...filter, ...p }), [filter, setFilter]);
  const clearAll = () => {
    setQ("");
    setFilter(normalizeNewsFilter({}));
  };

  // Debounced free-text search.
  useEffect(() => {
    const trimmed = q.trim();
    if ((filter.q ?? "") === trimmed) return;
    const t = setTimeout(() => patch({ q: trimmed || undefined }), 350);
    return () => clearTimeout(t);
  }, [q, filter.q, patch]);

  const feed = useNewsFeed(filter, initial);
  const pages = feed.data?.pages ?? [];
  const items = pages.flatMap((p) => p.items);
  const total = pages[0]?.total ?? 0;
  const filtered = !isDefaultNewsFilter(filter);
  const refreshing = feed.isFetching && !feed.isFetchingNextPage && !feed.isPending;

  // Infinite scroll sentinel (the "Load more" button remains as the accessible fallback).
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
    }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const count = activeCount(filter);
  const lead = !filtered ? items.find((i) => i.imageUrl) : undefined;
  const rest = lead ? items.filter((i) => i.id !== lead.id) : items;

  const panel = <FilterPanel filter={filter} facets={facets} onPatch={patch} />;

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar */}
      <div className="sticky top-[calc(var(--header-h)+42px)] z-[var(--z-sticky)] sticker p-3 md:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-[14rem] flex-1">
            <span className="sr-only">Search news</span>
            <span aria-hidden className="pointer-events-none absolute left-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-sun text-[#101421]"><Search className="size-4" /></span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search headlines and excerpts…"
              className="h-11 w-full rounded-full border-2 border-line-strong bg-surface-0 pl-12 pr-10 text-[15px] font-semibold text-ink-1 placeholder:text-ink-3 focus:outline-3 focus:outline-offset-2 focus:outline-accent"
            />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-ink-1">
                <X aria-hidden className="size-4" />
              </button>
            )}
          </label>
          <SegmentedControl
            label="Sort"
            options={[
              { value: "recent", label: "Latest" },
              { value: "relevant", label: "Most relevant" },
            ]}
            value={filter.sort}
            onChange={(v) => patch({ sort: v as NewsFilter["sort"] })}
          />
          <Button variant={panelOpen && isDesktop ? "primary" : "secondary"} aria-expanded={panelOpen} aria-controls="news-filter-panel" onClick={() => setPanelOpen((o) => !o)}>
            <SlidersHorizontal aria-hidden className="size-4" /> Filters
            {count > 0 && <span className="tabular rounded-full bg-white px-1.5 text-xs text-[#101421]">{count}</span>}
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="type-meta" aria-live="polite">
            {feed.isPending ? "Loading…" : <><span className="tabular text-ink-1">{nf.format(total)}</span> {total === 1 ? "article" : "articles"}{filtered ? " match" : ""}</>}
            {refreshing && <Spinner className="ml-2 inline-block size-3 align-middle" />}
          </p>
        </div>
        <div className="mt-2">
          <ActiveFilters filter={filter} facets={facets} onPatch={patch} onClear={clearAll} />
        </div>
      </div>

      <PickBoard filter={filter} facets={facets} onPatch={patch} />

      <div className={cn("grid gap-6", panelOpen && isDesktop && "lg:grid-cols-[minmax(0,1fr)_360px]")}>
        <div className={cn("min-w-0 transition-opacity duration-[var(--dur-2)]", refreshing && "opacity-60")} aria-busy={feed.isFetching}>
          {feed.isError && !items.length ? (
            <ErrorState
              title="Couldn't load the news feed"
              description={feed.error.message}
              action={
                <Button onClick={() => void feed.refetch()} variant="secondary">
                  Try again
                </Button>
              }
            />
          ) : feed.isPending ? (
            <FeedSkeleton />
          ) : items.length === 0 ? (
            <EmptyState
              title="No stories match"
              description={filtered ? "Try switching a group to Any, lowering the relevance threshold or widening the date range." : "No articles have been ingested yet."}
              action={
                filtered ? (
                  <Button onClick={clearAll} variant="secondary">
                    Clear all filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {lead && <ArticleCard article={lead} variant="lead" priority />}
              <ul className={cn("grid gap-4 sm:grid-cols-2", panelOpen && isDesktop ? "xl:grid-cols-2" : "lg:grid-cols-3", lead && "mt-6")}>
                {rest.map((a) => (
                  <li key={a.id} className={cn(a.isBreaking && !filtered && "sm:col-span-2")}>
                    <ArticleCard article={a} showRelevance={filtered} />
                  </li>
                ))}
              </ul>
              <div ref={sentinel} className="mt-8 flex justify-center">
                {hasNextPage ? (
                  <Button variant="secondary" onClick={() => void fetchNextPage()} disabled={isFetchingNextPage}>
                    {isFetchingNextPage ? <Spinner className="size-4" /> : null} Load more
                  </Button>
                ) : (
                  <p className="type-meta">That&rsquo;s everything{filtered ? " for these filters" : ""}.</p>
                )}
              </div>
              {feed.isFetchNextPageError && (
                <p role="alert" className="mt-2 text-center text-sm text-warn">
                  Couldn&rsquo;t load more stories.
                </p>
              )}
            </>
          )}
        </div>

        {panelOpen && isDesktop && (
          <aside id="news-filter-panel" aria-label="News filters" className="sticker self-start p-4 lg:sticky lg:top-[calc(var(--header-h)+200px)] lg:max-h-[calc(100vh-var(--header-h)-220px)] lg:overflow-y-auto">
            {panel}
          </aside>
        )}
      </div>

      {!isDesktop && (
        <Sheet
          open={panelOpen}
          onOpenChange={setPanelOpen}
          title="Filter news"
          side="right"
          footer={
            <div className="flex w-full items-center justify-between gap-3">
              <Button variant="ghost" onClick={clearAll} disabled={count === 0 && !filter.q}>
                Clear all
              </Button>
              <Button variant="primary" onClick={() => setPanelOpen(false)}>
                Show {nf.format(total)} {total === 1 ? "article" : "articles"}
              </Button>
            </div>
          }
        >
          <div id="news-filter-panel">{panel}</div>
        </Sheet>
      )}
    </div>
  );
}

export function FeedSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <Skeleton className="aspect-[21/9] w-full rounded-[28px]" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="sticker flex flex-col gap-3 overflow-hidden pb-4">
            <Skeleton className="aspect-video w-full" />
            <Skeleton className="mx-4 h-3 w-1/2" />
            <Skeleton className="mx-4 h-5 w-5/6" />
            <Skeleton className="mx-4 h-3 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
