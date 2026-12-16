import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CloudEdge } from "@/components/decor/clouds";
import { Floaty, Star } from "@/components/decor/doodles";
import { ForYouStrip } from "@/components/layout/home/for-you-strip";
import { HomeBanner } from "@/components/layout/home/home-banner";
import { CalendarStripSection, StandingsSection, WeekendSection } from "@/components/layout/home/motorsport-sections";
import { HeroSection, LatestNewsSection, TrendingDriversSection } from "@/components/layout/home/news-sections";
import { HeroSkeleton, ListSkeleton, StripSkeleton, TableSkeleton, WeekendSkeleton } from "@/components/layout/home/skeletons";
import { SectionHeader } from "@/components/ui/primitives";
import { parseScope } from "@/lib/url-state/championship-scope";

export const metadata: Metadata = {
  title: { absolute: "Apex Motorsport — F1, F2 & F3 news, data and 3D" },
  alternates: { canonical: "/" },
};

/**
 * Home — "motorsport intelligence dashboard". Every data section is an independent async server component
 * behind its own <Suspense>, with its own error/empty/unavailable handling, so one failing feature never
 * takes the page down. The static shell (headings + skeletons) prerenders; data streams at request time.
 * Scope comes from `?c=` (global championship switcher).
 */
export default function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const scope = searchParams.then((sp) => parseScope(sp.c));

  return (
    <div className="pb-8">
      <h1 className="sr-only">Apex Motorsport — Formula 1, Formula 2 and Formula 3 news and data</h1>

      <div className="page-container space-y-14 pt-6 md:space-y-16 md:pt-8">
        <HomeBanner />

        <section aria-labelledby="top-heading">
          <SectionHeader eyebrow="hot off the grid" title={<span id="top-heading">Top stories</span>} action={<SeeAll href="/news" label="All news" />} />
          <Suspense fallback={<HeroSkeleton />}>
            <HeroSection scope={scope} />
          </Suspense>
        </section>

        <ForYouStrip />
      </div>

      {/* Night-sky band: race weekend + calendar on white sticker cards */}
      <div className="mt-16 md:mt-20">
        <CloudEdge fill="#0b1233" className="-mb-px" />
        <div className="starry theme-night relative overflow-hidden py-12 md:py-16">
          <Floaty className="top-10 right-[8%] hidden w-12 md:block" rot={8}>
            <Star />
          </Floaty>
          <Floaty className="top-1/2 left-[2%] hidden w-8 lg:block" delay={1.5} rot={-8}>
            <Star fill="#9fdcff" />
          </Floaty>
          <div className="page-container space-y-14">
            <section aria-labelledby="weekend-heading">
              <SectionHeader eyebrow="race weekend" title={<span id="weekend-heading">On track</span>} action={<SeeAll href="/races" label="Calendar" night />} />
              <Suspense fallback={<WeekendSkeleton />}>
                <WeekendSection scope={scope} />
              </Suspense>
            </section>
            <section aria-labelledby="calendar-heading">
              <SectionHeader eyebrow="coming up" title={<span id="calendar-heading">Calendar</span>} action={<SeeAll href="/races" label="Full calendar" night />} />
              <Suspense fallback={<StripSkeleton />}>
                <CalendarStripSection scope={scope} />
              </Suspense>
            </section>
          </div>
        </div>
        <CloudEdge fill="#0b1233" flip className="-mt-px" />
      </div>

      <div className="page-container mt-14 grid gap-12 md:mt-16 lg:grid-cols-12 lg:gap-10">
        <div className="min-w-0 lg:col-span-8">
          <Suspense fallback={<ListSkeleton rows={8} thumbs />}>
            <LatestNewsSection scope={scope} />
          </Suspense>
        </div>

        <aside className="min-w-0 space-y-12 lg:col-span-4" aria-label="Data rail">
          <section aria-labelledby="trending-heading">
            <SectionHeader eyebrow="most talked about · 7 days" title={<span id="trending-heading">Trending</span>} />
            <Suspense fallback={<TableSkeleton rows={8} />}>
              <TrendingDriversSection scope={scope} />
            </Suspense>
          </section>

          <section aria-labelledby="standings-heading">
            <SectionHeader
              eyebrow="the title fight"
              title={<span id="standings-heading">Standings</span>}
              action={<SeeAll href="/championships" label="All" />}
            />
            <Suspense fallback={<TableSkeleton />}>
              <StandingsSection scope={scope} />
            </Suspense>
          </section>
        </aside>
      </div>
    </div>
  );
}

function SeeAll({ href, label, night = false }: { href: string; label: string; night?: boolean }) {
  return (
    <Link
      href={href}
      className={
        night
          ? "inline-flex h-10 items-center rounded-full border-2 border-white bg-transparent px-4 text-[13px] font-extrabold text-white hover:bg-white hover:text-[#101421]"
          : "inline-flex h-10 items-center rounded-full border-2 border-line-strong bg-surface-1 px-4 text-[13px] font-extrabold text-ink-1 shadow-[-2px_2px_0_0_var(--color-line-strong)] hover:bg-sun-soft"
      }
    >
      {label} →
    </Link>
  );
}
