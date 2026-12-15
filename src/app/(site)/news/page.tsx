import type { Metadata } from "next";
import { Suspense } from "react";
import { getNewsFacets, queryNews } from "@/features/news/server";
import { FeedSkeleton, NewsExplorer } from "@/features/news/components/news-explorer";
import { NEWS_PAGE_SIZE } from "@/features/news/lib/types";
import { parseNewsFilter } from "@/lib/url-state/news-filter";

export const metadata: Metadata = {
  title: "News",
  description: "F1, F2 and F3 news from the paddock's leading publishers — filter by driver, team, race, topic and more.",
  alternates: { canonical: "/news" },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Static shell (masthead + skeleton) prerenders; the filtered feed streams at request time. */
export default function NewsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="page-container pb-16 pt-6 md:pt-10">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="type-eyebrow">Newsroom · F1 · F2 · F3</p>
          <h1 className="type-h1 mt-1 text-ink-1">News</h1>
        </div>
        <p className="max-w-md text-sm text-ink-2">
          Headlines and short excerpts from publisher feeds, de-duplicated and tagged by driver, team and race. Every story links to the original.
        </p>
      </header>
      <Suspense fallback={<FeedSkeleton />}>
        <NewsFeed searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewsFeed({ searchParams }: { searchParams: SearchParams }) {
  const filter = parseNewsFilter(await searchParams);
  const [page, facets] = await Promise.all([queryNews(filter, { limit: NEWS_PAGE_SIZE }), getNewsFacets()]);
  return <NewsExplorer initialFilter={filter} initialPage={page} facets={facets} />;
}
