import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { HeroSearch } from "@/components/search/hero-search";
import { Floaty, Star } from "@/components/decor/doodles";
import { cn } from "@/lib/utils";
import { runSearch } from "@/app/api/search/run-search";
import { formatDayMonth } from "@/components/layout/format";
import { SEARCH_GROUPS, SEARCH_MIN_CHARS, type SearchGroupKey, type SearchHit } from "@/components/layout/search/types";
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

const isType = (v: string): v is SearchGroupKey => (SEARCH_GROUPS as readonly string[]).includes(v);

export default function SearchPage({ searchParams }: { searchParams: SP }) {
  const q = searchParams.then((sp) => first(sp.q).trim().slice(0, 100));
  const type = searchParams.then((sp) => {
    const t = first(sp.type);
    return isType(t) ? t : null;
  });
  return (
    <div className="page-container pt-8 pb-8 md:pt-12">
      <section className="relative isolate overflow-hidden rounded-[32px] border-[2.5px] border-line-strong bg-[linear-gradient(180deg,#9fdcff,#fff6e5)] px-5 py-10 shadow-[var(--shadow-sticker-lg)] md:px-10 md:py-12">
        <Floaty className="top-6 right-[8%] hidden w-12 md:block" rot={8}>
          <Star />
        </Floaty>
        <Floaty className="right-[22%] bottom-6 hidden w-8 md:block" delay={1} rot={-8}>
          <Star fill="#ff6a8a" />
        </Floaty>
        <p className="-rotate-2 font-script text-2xl font-bold text-accent md:text-3xl">where to?</p>
        <h1 className="type-hero mb-6 text-[#101421] [text-shadow:-3px_3px_0_#fff]">Search</h1>
        <Suspense fallback={<HeroSearch id="search-q" className="max-w-3xl" />}>
          {Promise.all([q, type]).then(([value, t]) => (
            <HeroSearch id="search-q" defaultValue={value} hidden={{ type: t ?? undefined }} suggestions={!value} autoFocus={!value} className="max-w-3xl" />
          ))}
        </Suspense>
      </section>
      <div className="mt-10">
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <Results q={q} type={type} />
        </Suspense>
      </div>
    </div>
  );
}

async function Results({ q: qP, type: typeP }: { q: Promise<string>; type: Promise<SearchGroupKey | null> }) {
  const [q, type] = await Promise.all([qP, typeP]);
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
  const shown = type ? res.groups.filter((g) => g.key === type) : res.groups;
  const tabHref = (t: SearchGroupKey | null) => `/search?${new URLSearchParams({ q, ...(t ? { type: t } : {}) }).toString()}`;
  return (
    <div className="space-y-12">
      <div className="flex flex-col gap-4">
        <p className="text-[14px] font-bold text-ink-2" aria-live="polite">
          {res.total} result{res.total === 1 ? "" : "s"} for <span className="text-ink-1">“{q}”</span>
          {res.degraded.length > 0 && <span className="ml-2 text-warn">· partial: {res.degraded.join(", ")} unavailable</span>}
        </p>
        <nav aria-label="Filter results by type" className="flex flex-wrap gap-2">
          {[{ key: null as SearchGroupKey | null, label: "Everything", count: res.total }, ...res.groups.map((g) => ({ key: g.key, label: g.label, count: g.items.length }))].map((t) => {
            const on = t.key === type;
            return (
              <Link
                key={t.key ?? "all"}
                href={tabHref(t.key)}
                aria-current={on ? "page" : undefined}
                scroll={false}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-full border-2 border-line-strong px-4 text-sm font-extrabold transition-[transform,box-shadow] duration-200 ease-[var(--ease-bounce)]",
                  on ? "bg-[#101421] text-white shadow-[-3px_3px_0_0_var(--color-accent)]" : "bg-surface-1 text-ink-1 hover:-translate-y-0.5",
                )}
              >
                {t.label}
                <span className={cn("rounded-full px-1.5 text-[11px]", on ? "bg-white/20" : "bg-surface-2")}>{t.count}</span>
              </Link>
            );
          })}
        </nav>
      </div>
      {shown.length === 0 && <EmptyState title={`No ${type} matches for “${q}”`} description="Try another tab — or everything." />}
      {shown.map((g) => (
        <section key={g.key} aria-labelledby={`g-${g.key}`}>
          <SectionHeader title={<span id={`g-${g.key}`}>{g.label}</span>} eyebrow={`${g.items.length} found`} />
          <ul className={g.key === "news" ? "grid gap-4" : "tilt-grid grid gap-5 sm:grid-cols-2 lg:grid-cols-3"}>
            {g.items.map((hit) => (g.key === "news" ? <NewsRow key={hit.id} hit={hit} /> : <EntityTile key={hit.id} hit={hit} />))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function EntityTile({ hit }: { hit: SearchHit }) {
  return (
    <li className="sticker sticker-hover group relative flex items-center gap-3 p-4">
      <span aria-hidden className="size-10 shrink-0 rounded-full border-2 border-line-strong" style={{ backgroundColor: hit.color ?? "var(--color-sun-soft)" }} />
      <div className="min-w-0 flex-1">
        <Link href={hit.href} className="block truncate font-display text-lg text-ink-1 uppercase after:absolute after:inset-0 group-hover:text-accent">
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
    <li className="sticker sticker-hover group relative flex items-start gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <h3 className="type-headline text-ink-1 group-hover:text-accent">
          <Link href={hit.href} className="after:absolute after:inset-0">
            {hit.label}
          </Link>
        </h3>
        <p className="type-meta mt-1 flex items-center gap-2">
          {hit.championship && <ChampionshipBadge code={hit.championship} />}
          <span className="text-ink-2">{hit.sublabel}</span>
          {hit.date && <time dateTime={hit.date}>· {formatDayMonth(hit.date)}</time>}
        </p>
      </div>
      <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-ink-3 group-hover:text-accent" aria-hidden />
    </li>
  );
}
