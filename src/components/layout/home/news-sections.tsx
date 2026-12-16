import "server-only";
import Link from "next/link";
import { cache } from "react";
import { ArrowUpRight } from "lucide-react";
import type { ChampionshipCode, EntityRef } from "@/contracts/common";
import type { ArticleCard } from "@/contracts/news";
import { getHomeNews, getTrendingDrivers } from "@/features/news/server";
import { ImageWithScrim } from "@/components/ui/image-with-scrim";
import { ChampionshipBadge, EmptyState, ErrorState, FixtureBadge, SectionHeader } from "@/components/ui/primitives";
import { logger } from "@/server/logger";
import { isAllScope, withScope } from "@/lib/url-state/championship-scope";
import { newsFilterHref } from "@/lib/url-state/news-filter";
import { cn } from "@/lib/utils";
import { timeAgo } from "../format";
import { articleHref, driverHref } from "../routes";
import { requestNow } from "./request-time";
import { CompactEmpty, CompactError } from "./compact-states";

/** One getHomeNews() per request, shared by the hero, top-stories and stream sections. */
const loadHomeNews = cache(async () => getHomeNews());

const CATEGORY_LABEL: Record<ArticleCard["category"], string> = {
  RACE_REPORT: "Race report",
  QUALIFYING: "Qualifying",
  TRANSFER: "Driver market",
  TECHNICAL: "Technical",
  INTERVIEW: "Interview",
  ANALYSIS: "Analysis",
  OFFICIAL: "Official",
  REGULATIONS: "Regulations",
  BUSINESS: "Business",
  OTHER: "News",
};

function inScope(a: ArticleCard, scope: readonly ChampionshipCode[]) {
  return isAllScope(scope) || a.championships.length === 0 || a.championships.some((c) => scope.includes(c));
}

/** Where "explore coverage" goes: the article's primary driver/team, else its championship(s). */
function exploreHref(a: ArticleCard): { href: string; label: string } {
  const primary = a.tags.find((t) => t.isPrimary && (t.kind === "driver" || t.kind === "team")) ??
    a.tags.find((t) => t.kind === "driver" || t.kind === "team");
  if (primary?.kind === "driver") return { href: newsFilterHref("/news", { drivers: [primary.slug] }), label: `More on ${primary.label}` };
  if (primary?.kind === "team") return { href: newsFilterHref("/news", { teams: [primary.slug] }), label: `More on ${primary.label}` };
  return { href: newsFilterHref("/news", { championships: a.championships }), label: "Explore coverage" };
}

function Badges({ a, className }: { a: ArticleCard; className?: string }) {
  if (!a.championships.length && !a.provenance.isFixture) return null;
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {a.championships.map((c) => (
        <ChampionshipBadge key={c} code={c} />
      ))}
      {a.provenance.isFixture && <FixtureBadge />}
    </span>
  );
}

function Meta({ a, now, className }: { a: ArticleCard; now: number; className?: string }) {
  return (
    <p className={cn("type-meta flex flex-wrap items-center gap-x-2", className)}>
      <span className="text-ink-2">{a.publisher.name}</span>
      <span aria-hidden>·</span>
      <time dateTime={a.publishedAt}>{timeAgo(a.publishedAt, now)}</time>
    </p>
  );
}

type HomeNews = { featured: ArticleCard | null; breaking: ArticleCard[]; latest: ArticleCard[]; trending: ArticleCard[] };

/** Deterministic split of the home news payload so hero, top stories and stream never repeat each other. */
function pickHomeStories(home: HomeNews, scope: readonly ChampionshipCode[]) {
  const ok = (a: ArticleCard | null | undefined): a is ArticleCard => !!a && inScope(a, scope);
  const hero = [home.featured, ...home.breaking, ...home.latest].find(ok) ?? null;
  const seen = new Set(hero ? [hero.id] : []);
  const take = (list: (ArticleCard | null)[], n: number) => {
    const out: ArticleCard[] = [];
    for (const a of list) {
      if (out.length >= n) break;
      if (ok(a) && !seen.has(a.id)) {
        seen.add(a.id);
        out.push(a);
      }
    }
    return out;
  };
  const top = take([...home.breaking, ...home.trending, ...home.latest], 5);
  const stream = take(home.latest, 10);
  return { hero, top, stream };
}

/* ───────────────────────── Hero + top stories ───────────────────────── */

export async function HeroSection({ scope: scopeP }: { scope: Promise<ChampionshipCode[]> }) {
  const now = await requestNow();
  const scope = await scopeP;
  let home: HomeNews;
  try {
    home = await loadHomeNews();
  } catch (e) {
    logger.error("home.hero failed", { err: String(e) });
    return (
      <ErrorState
        title="Top stories are unavailable"
        description="We couldn't reach the news service. Latest data and standings below may still load."
      />
    );
  }

  const { hero, top } = pickHomeStories(home, scope);
  if (!hero) {
    return (
      <EmptyState
        title="No stories yet"
        description="Headlines appear here as soon as publisher feeds have been ingested for the selected championships."
      />
    );
  }
  const explore = exploreHref(hero);

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
      <article className="group relative lg:col-span-8">
        <ImageWithScrim src={hero.imageUrl} alt="" ratio="none" priority zoomOnHover className="aspect-[4/5] sm:aspect-[16/10] lg:aspect-[16/9]">
          <div className="max-w-3xl">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {hero.isBreaking && (
                <span className="slant-r bg-live px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.2em] text-white uppercase">Breaking</span>
              )}
              <span className="font-mono text-[11px] tracking-[0.2em] text-ink-1/80 uppercase">{CATEGORY_LABEL[hero.category]}</span>
              <Badges a={hero} />
            </div>
            <h2 className="type-h1 text-balance text-ink-1">
              <a href={articleHref(hero)} className="after:absolute after:inset-0 focus-visible:outline-none">
                {hero.title}
              </a>
            </h2>
            {hero.excerpt && <p className="mt-3 line-clamp-2 max-w-2xl text-sm text-ink-1/80 md:text-base">{hero.excerpt}</p>}
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Meta a={hero} now={now} className="text-ink-1/70" />
              <a
                href={hero.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[11px] tracking-[0.15em] text-ink-1 uppercase hover:text-accent"
              >
                Read at {hero.publisher.name} <ArrowUpRight className="h-3 w-3" aria-hidden />
              </a>
              <Link
                href={explore.href}
                className="font-mono text-[11px] tracking-[0.15em] text-ink-1 uppercase underline-offset-4 hover:text-accent hover:underline"
              >
                {explore.label} →
              </Link>
            </div>
          </div>
        </ImageWithScrim>
        <span aria-hidden className="pointer-events-none absolute inset-0 ring-1 ring-transparent ring-inset transition group-focus-within:ring-accent" />
      </article>

      <aside aria-labelledby="top-stories" className="lg:col-span-4">
        <h2 id="top-stories" className="mb-1 flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-ink-3 uppercase">
          <span aria-hidden className="h-px w-4 bg-accent" />
          Top stories
        </h2>
        {top.length === 0 ? (
          <CompactEmpty title="Nothing else yet">More headlines arrive with the next feed refresh.</CompactEmpty>
        ) : (
          <ol className="divide-y divide-line">
            {top.map((a, i) => (
              <li key={a.id} className="group relative flex gap-4 py-4">
                <span className="type-number w-7 shrink-0 text-2xl text-ink-3 group-hover:text-accent">{i + 1}</span>
                <div className="min-w-0">
                  <div className="mb-1 flex items-center gap-2">
                    {a.isBreaking && <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-live uppercase">Breaking</span>}
                    <Badges a={a} />
                  </div>
                  <h3 className="type-headline text-ink-1 group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">
                    <a href={articleHref(a)} className="after:absolute after:inset-0">
                      {a.title}
                    </a>
                  </h3>
                  <Meta a={a} now={now} className="mt-1.5" />
                </div>
              </li>
            ))}
          </ol>
        )}
      </aside>
    </div>
  );
}

/* ───────────────────────── Latest stream ───────────────────────── */

export async function LatestNewsSection({ scope: scopeP }: { scope: Promise<ChampionshipCode[]> }) {
  const now = await requestNow();
  const scope = await scopeP;
  const allNews = withScope("/news", scope);
  const header = (
    <SectionHeader
      eyebrow="Across the paddock"
      title="Latest"
      action={
        <Link href={allNews} className="font-mono text-[11px] tracking-[0.15em] text-ink-2 uppercase hover:text-ink-1">
          All news →
        </Link>
      }
    />
  );

  let home: HomeNews;
  try {
    home = await loadHomeNews();
  } catch (e) {
    logger.error("home.latest failed", { err: String(e) });
    return (
      <section aria-label="Latest news">
        {header}
        <ErrorState title="Latest news is unavailable" description="Please try again shortly." />
      </section>
    );
  }

  // Skip what the hero block already shows.
  const items = pickHomeStories(home, scope).stream;

  return (
    <section aria-label="Latest news">
      {header}
      {items.length === 0 ? (
        <EmptyState title="No recent stories" description="Nothing new for the selected championships yet." />
      ) : (
        <ul className="divide-y divide-line">
          {items.map((a) => (
            <li key={a.id} className="group relative flex gap-4 py-4 first:pt-0 md:gap-5">
              <ImageWithScrim src={a.imageUrl} alt="" ratio="3/2" scrim="none" zoomOnHover className="w-28 shrink-0 sm:w-40 md:w-48" />
              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] tracking-[0.18em] text-ink-3 uppercase">{CATEGORY_LABEL[a.category]}</span>
                  <Badges a={a} />
                </div>
                <h3 className="type-headline text-pretty text-ink-1 group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4 md:text-xl">
                  <a href={articleHref(a)} className="after:absolute after:inset-0">
                    {a.title}
                  </a>
                </h3>
                {a.excerpt && <p className="mt-1.5 line-clamp-2 hidden text-sm text-ink-2 sm:block">{a.excerpt}</p>}
                <Meta a={a} now={now} className="mt-2" />
              </div>
              <ArrowUpRight className="mt-1 hidden h-4 w-4 shrink-0 text-ink-3 group-hover:text-ink-1 md:block" aria-label="Opens at publisher" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ───────────────────────── Trending drivers ───────────────────────── */

export async function TrendingDriversSection({ scope: scopeP }: { scope: Promise<ChampionshipCode[]> }) {
  await requestNow(); // request-time: trending reads the clock + runtime cache, never prerender it
  const scope = await scopeP;
  let drivers: (EntityRef & { articleCount: number })[];
  try {
    drivers = await getTrendingDrivers({ limit: 8, days: 7, championship: scope.length === 1 ? scope[0] : undefined });
  } catch (e) {
    logger.error("home.trending failed", { err: String(e) });
    return <CompactError what="Trending drivers" />;
  }
  const list = drivers.filter((d) => !d.championship || scope.includes(d.championship));
  if (!list.length) {
    return <CompactEmpty title="No trends yet">Driver mentions are counted over the last 7 days of coverage.</CompactEmpty>;
  }
  const max = Math.max(...list.map((d) => d.articleCount), 1);
  return (
    <ol className="divide-y divide-line border-y border-line">
      {list.map((d, i) => (
        <li key={d.id} className="group relative flex items-center gap-3 py-2.5">
          <span className="type-data w-5 text-right text-ink-3">{i + 1}</span>
          <span aria-hidden className="h-7 w-1 shrink-0" style={{ backgroundColor: d.color ?? "var(--color-line-strong)" }} />
          <div className="min-w-0 flex-1">
            <Link href={driverHref(d.slug)} className="block truncate font-display font-semibold text-ink-1 uppercase italic stretch-semi after:absolute after:inset-0 group-hover:text-accent">
              {d.label}
            </Link>
            <span aria-hidden className="mt-1 block h-0.5 bg-surface-3">
              <span className="block h-full bg-ink-3 group-hover:bg-accent" style={{ width: `${Math.max(6, (d.articleCount / max) * 100)}%` }} />
            </span>
          </div>
          {d.championship && <ChampionshipBadge code={d.championship} />}
          <span className="type-data w-8 text-right text-ink-2" title={`${d.articleCount} articles in 7 days`}>
            {d.articleCount}
          </span>
        </li>
      ))}
    </ol>
  );
}
