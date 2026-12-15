import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ForYouStrip } from "@/components/layout/home/for-you-strip";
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
    <div className="page-container space-y-14 pt-6 pb-8 md:space-y-16 md:pt-8">
      <h1 className="sr-only">Apex Motorsport — Formula 1, Formula 2 and Formula 3 news and data</h1>

      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection scope={scope} />
      </Suspense>

      <ForYouStrip />

      <section aria-labelledby="weekend-heading">
        <SectionHeader eyebrow="Race weekend" title={<span id="weekend-heading">On track</span>} action={<SeeAll href="/races" label="Calendar" />} />
        <Suspense fallback={<WeekendSkeleton />}>
          <WeekendSection scope={scope} />
        </Suspense>
      </section>

      <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-8">
          <Suspense fallback={<ListSkeleton rows={8} thumbs />}>
            <LatestNewsSection scope={scope} />
          </Suspense>
        </div>

        <aside className="space-y-12 lg:col-span-4" aria-label="Data rail">
          <section aria-labelledby="trending-heading">
            <SectionHeader eyebrow="Most covered · 7 days" title={<span id="trending-heading">Trending</span>} />
            <Suspense fallback={<TableSkeleton rows={8} />}>
              <TrendingDriversSection scope={scope} />
            </Suspense>
          </section>

          <section aria-labelledby="standings-heading">
            <SectionHeader
              eyebrow="Championship"
              title={<span id="standings-heading">Standings</span>}
              action={<SeeAll href="/championships" label="All" />}
            />
            <Suspense fallback={<TableSkeleton />}>
              <StandingsSection scope={scope} />
            </Suspense>
          </section>
        </aside>
      </div>

      <section aria-labelledby="calendar-heading">
        <SectionHeader eyebrow="Upcoming" title={<span id="calendar-heading">Calendar</span>} action={<SeeAll href="/races" label="Full calendar" />} />
        <Suspense fallback={<StripSkeleton />}>
          <CalendarStripSection scope={scope} />
        </Suspense>
      </section>
    </div>
  );
}

function SeeAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="font-mono text-[11px] tracking-[0.15em] text-ink-2 uppercase hover:text-ink-1">
      {label} →
    </Link>
  );
}
