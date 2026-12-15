import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { runSearch } from "@/app/api/search/run-search";
import { formatDayMonth } from "@/components/layout/format";
import { SEARCH_MIN_CHARS, type SearchHit } from "@/components/layout/search/types";
import { ListSkeleton } from "@/components/layout/home/skeletons";
import { ChampionshipBadge, EmptyState, ErrorState, SectionHeader } from "@/components/ui/primitives";
import { logger } from "@/server/logger";

export const metadata: Metadata = {
  title: "Search",
  description: "Search drivers, teams, races, circuits, championships and news across F1, F2 and F3.",
  robots: { index: false, follow: true },
};

type SP = Promise<Record<string, string | string[] | undefined>>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function SearchPage({ searchParams }: { searchParams: SP }) {
  const q = searchParams.then((sp) => first(sp.q).trim().slice(0, 100));
  return (
    <div className="page-container pt-8 pb-8 md:pt-12">
      <p className="type-eyebrow mb-2">Search</p>
      <Suspense fallback={<SearchForm defaultValue="" />}>
        {q.then((value) => (
          <SearchForm defaultValue={value} />
        ))}
      </Suspense>
      <div className="mt-10">
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <Results q={q} />
        </Suspense>
      </div>
    </div>
  );
}

function SearchForm({ defaultValue }: { defaultValue: string }) {
  return (
    <Form action="/search" role="search" className="flex items-stretch border-b-2 border-line-strong focus-within:border-accent">
      <label htmlFor="search-q" className="sr-only">
        Search drivers, teams, races, circuits and news
      </label>
      <Search className="mr-3 h-6 w-6 shrink-0 self-center text-ink-3" aria-hidden />
      <input
        id="search-q"
        key={defaultValue}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Verstappen, Monza, McLaren, sprint format…"
        maxLength={100}
        autoComplete="off"
        className="type-h1 min-w-0 flex-1 bg-transparent py-3 text-ink-1 normal-case not-italic placeholder:text-ink-3/60 focus:outline-none"
      />
      <button
        type="submit"
        className="ml-3 self-center border border-line-strong px-4 py-2 font-display text-sm font-semibold tracking-wide uppercase hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
      >
        Search
      </button>
    </Form>
  );
}

async function Results({ q: qP }: { q: Promise<string> }) {
  const q = await qP;
  if (q.length < SEARCH_MIN_CHARS) {
    return (
      <EmptyState
        title="Start typing"
        description={`Enter at least ${SEARCH_MIN_CHARS} characters. Tip: press Ctrl K (⌘K on Mac) or / anywhere to search instantly.`}
      />
    );
  }
  let res: Awaited<ReturnType<typeof runSearch>>;
  try {
    res = await runSearch(q, { perGroup: 20, newsLimit: 30 });
  } catch (e) {
    logger.error("search.page failed", { err: String(e) });
    return <ErrorState title="Search is unavailable" description="Please try again in a moment." />;
  }
  if (res.total === 0) {
    return (
      <EmptyState
        title={`No matches for “${q}”`}
        description={
          res.degraded.length
            ? `Some sources (${res.degraded.join(", ")}) didn't respond, so results may be incomplete.`
            : "Try a surname, a team, a circuit or a country."
        }
      />
    );
  }
  return (
    <div className="space-y-12">
      <p className="type-meta" aria-live="polite">
        {res.total} result{res.total === 1 ? "" : "s"} for <span className="text-ink-1">“{q}”</span>
        {res.degraded.length > 0 && <span className="ml-2 text-warn">· partial: {res.degraded.join(", ")} unavailable</span>}
      </p>
      {res.groups.map((g) => (
        <section key={g.key} aria-labelledby={`g-${g.key}`}>
          <SectionHeader title={<span id={`g-${g.key}`}>{g.label}</span>} eyebrow={`${g.items.length} found`} />
          <ul className={g.key === "news" ? "divide-y divide-line" : "grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3"}>
            {g.items.map((hit) => (g.key === "news" ? <NewsRow key={hit.id} hit={hit} /> : <EntityTile key={hit.id} hit={hit} />))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function EntityTile({ hit }: { hit: SearchHit }) {
  return (
    <li className="group relative flex items-center gap-3 bg-surface-1 p-4 hover:bg-surface-2">
      <span aria-hidden className="h-10 w-1 shrink-0" style={{ backgroundColor: hit.color ?? "var(--color-line-strong)" }} />
      <div className="min-w-0 flex-1">
        <Link href={hit.href} className="block truncate font-display text-lg font-semibold text-ink-1 uppercase italic stretch-semi after:absolute after:inset-0 group-hover:text-accent">
          {hit.label}
        </Link>
        {hit.sublabel && <p className="type-meta truncate">{hit.sublabel}</p>}
      </div>
      {hit.championship && <ChampionshipBadge code={hit.championship} />}
    </li>
  );
}

function NewsRow({ hit }: { hit: SearchHit }) {
  return (
    <li className="group relative flex items-start gap-4 py-4">
      <div className="min-w-0 flex-1">
        <h3 className="type-headline text-ink-1 group-hover:underline group-hover:underline-offset-4">
          <a href={hit.href} target="_blank" rel="noopener noreferrer" className="after:absolute after:inset-0">
            {hit.label}
          </a>
        </h3>
        <p className="type-meta mt-1 flex items-center gap-2">
          {hit.championship && <ChampionshipBadge code={hit.championship} />}
          <span className="text-ink-2">{hit.sublabel}</span>
          {hit.date && <time dateTime={hit.date}>· {formatDayMonth(hit.date)}</time>}
        </p>
      </div>
      <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-ink-3" aria-label="Opens at publisher" />
    </li>
  );
}
