import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatDate } from "@/components/layout/format";
import { ListSkeleton } from "@/components/layout/home/skeletons";
import { ChampionshipBadge, EmptyState, ErrorState, FixtureBadge, SectionHeader } from "@/components/ui/primitives";
import { db } from "@/server/db";
import { logger } from "@/server/logger";

export const metadata: Metadata = {
  title: "Data sources & licences",
  description: "Where every number, headline and model on Apex Motorsport comes from — providers, coverage, licence terms and what is a development fixture.",
};

const PROVIDERS = [
  {
    name: "Jolpica F1 API",
    href: "https://github.com/jolpica/jolpica-f1",
    slug: "jolpica",
    covers: "F1 calendar, race & qualifying results, driver/constructor standings, drivers, teams, history (1950→)",
    licence:
      "Free and open community API (successor to Ergast), no key. Rate-limited (≈4 req/s burst, ≈500 req/h). Data is synced into our database on a schedule — never requested per page view — and attributed.",
    championships: ["F1"] as const,
  },
  {
    name: "OpenF1",
    href: "https://openf1.org",
    slug: "openf1",
    covers: "F1 sessions, lap & sector timing, stints, pit stops, positions, car telemetry, location, race control, weather (2023→)",
    licence:
      "Unofficial, free for historical data (rate-limited). Real-time data requires a paid OpenF1 account — without it, our Live page shows the latest completed session clearly labelled HISTORICAL. Not affiliated with Formula 1.",
    championships: ["F1"] as const,
  },
  {
    name: "Publisher RSS feeds",
    href: "#news",
    slug: "rss",
    covers: "News headlines, short excerpts (≤300 characters as provided in the feed), images as provided, publish time",
    licence:
      "We show only the headline, the feed's own excerpt and image, with attribution, and always link to the original article. We never reproduce full text. Feeds are polled no more than every 10 minutes and robots/terms are respected.",
    championships: ["F1", "F2", "F3"] as const,
  },
];

export default function DataSourcesPage() {
  return (
    <div className="page-container max-w-5xl pt-10 pb-8 md:pt-14">
      <p className="type-eyebrow mb-3">About</p>
      <h1 className="type-h1 text-ink-1">Data sources &amp; licences</h1>
      <p className="type-body mt-4 max-w-2xl text-ink-2">
        Apex never fabricates results, statistics, news or &ldquo;live&rdquo; state. Every data view shows its source and
        when it was last updated. When a provider isn&apos;t available we say so instead of filling the gap.
      </p>

      <section className="mt-14" aria-labelledby="providers">
        <SectionHeader eyebrow="Providers" title={<span id="providers">Motorsport data</span>} />
        <ul className="divide-y-2 divide-dashed divide-line rounded-[22px] border-[2.5px] border-line-strong bg-surface-1 px-4 shadow-sticker">
          {PROVIDERS.map((p) => (
            <li key={p.slug} className="grid gap-3 py-6 md:grid-cols-12 md:gap-6">
              <div className="md:col-span-4">
                <p className="font-display text-xl font-bold text-ink-1 uppercase">
                  {p.href.startsWith("http") ? (
                    <a href={p.href} target="_blank" rel="noopener noreferrer" className="hover:text-accent">
                      {p.name} ↗
                    </a>
                  ) : (
                    <a href={p.href} className="hover:text-accent">
                      {p.name}
                    </a>
                  )}
                </p>
                <p className="mt-2 flex gap-1">
                  {p.championships.map((c) => (
                    <ChampionshipBadge key={c} code={c} />
                  ))}
                </p>
                <p className="type-meta mt-2">source id: {p.slug}</p>
              </div>
              <div className="space-y-2 text-sm md:col-span-8">
                <p className="text-ink-1">{p.covers}</p>
                <p className="text-ink-2">{p.licence}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14" aria-labelledby="f2f3">
        <SectionHeader eyebrow="Coverage gaps" title={<span id="f2f3">F2, F3 &amp; fixtures</span>} />
        <div className="grid gap-6 text-sm md:grid-cols-2">
          <div className="space-y-3 text-ink-2">
            <p>
              There is <strong className="text-ink-1">no public API</strong> for FIA Formula 2 or Formula 3 timing,
              results or standings, and scraping the official sites would breach their terms. Those require a licensed
              sports-data feed, which our provider interface is ready for.
            </p>
            <p>Until one is connected, F2/F3 results, standings and statistics show a &ldquo;Data unavailable&rdquo; state — never estimates.</p>
          </div>
          <div className="space-y-3 border border-fixture/40 bg-fixture/5 p-5 text-ink-2">
            <FixtureBadge />
            <p>
              F2/F3 <strong className="text-ink-1">rosters and calendars</strong> may be shown from clearly-labelled
              development fixtures so the product can be evaluated. Anything carrying this badge is not real data.
            </p>
            <p>Fixtures are never used for results, standings, lap times, telemetry or news.</p>
          </div>
        </div>
      </section>

      <section className="mt-14" aria-labelledby="three">
        <SectionHeader eyebrow="3D" title={<span id="three">Cars, helmets &amp; circuits</span>} />
        <p className="max-w-3xl text-sm text-ink-2">
          Team liveries and driver helmets are intellectual property and no licensed models are available, so 3D cars and
          helmets are <strong className="text-ink-1">procedural representative models</strong> in team colours, always
          labelled &ldquo;Representative model&rdquo;. Circuit layouts are derived from OpenF1 car-location samples over a
          lap and labelled with that source.
        </p>
      </section>

      <section id="news" className="mt-14 scroll-mt-28" aria-labelledby="news-heading">
        <SectionHeader eyebrow="News" title={<span id="news-heading">Publishers</span>} />
        <Suspense fallback={<ListSkeleton rows={5} />}>
          <Publishers />
        </Suspense>
      </section>

      <section className="mt-14" aria-labelledby="sync-heading">
        <SectionHeader eyebrow="Freshness" title={<span id="sync-heading">Sync status</span>} />
        <Suspense fallback={<ListSkeleton rows={3} />}>
          <SyncStatus />
        </Suspense>
      </section>

      <section className="mt-14 border-t border-line pt-6 text-xs leading-relaxed text-ink-3">
        <p>
          Apex Motorsport is not affiliated with Formula 1, the FIA, Formula One Management, FIA Formula 2, FIA Formula 3
          or any team or publisher. All trademarks belong to their owners. Found a sourcing problem?{" "}
          <Link href="/" className="text-ink-2 underline underline-offset-4">
            Back to home
          </Link>
          .
        </p>
      </section>
    </div>
  );
}

async function Publishers() {
  await connection();
  let sources: { slug: string; name: string; homepage: string; kind: string; championshipHint: "F1" | "F2" | "F3" | null; enabled: boolean; licenceNote: string | null; lastFetchedAt: Date | null }[];
  try {
    sources = await db.newsSource.findMany({
      orderBy: { name: "asc" },
      select: { slug: true, name: true, homepage: true, kind: true, championshipHint: true, enabled: true, licenceNote: true, lastFetchedAt: true },
    });
  } catch (e) {
    logger.error("data-sources.publishers failed", { err: String(e) });
    return <ErrorState title="Publisher list unavailable" description="The source registry couldn't be read right now." />;
  }
  if (!sources.length) return <EmptyState title="No publishers configured" description="News sources are added by the ingestion service." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="type-eyebrow border-b border-line text-left">
            <th scope="col" className="py-2 pr-4 font-normal">Publisher</th>
            <th scope="col" className="py-2 pr-4 font-normal">Type</th>
            <th scope="col" className="py-2 pr-4 font-normal">Series</th>
            <th scope="col" className="py-2 pr-4 font-normal">Terms</th>
            <th scope="col" className="py-2 font-normal">Last fetched</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sources.map((s) => (
            <tr key={s.slug} className={s.enabled ? "" : "text-ink-3"}>
              <td className="py-2.5 pr-4">
                <a href={s.homepage} target="_blank" rel="noopener noreferrer" className="text-ink-1 hover:text-accent">
                  {s.name}
                </a>
                {!s.enabled && <span className="type-meta ml-2">(disabled)</span>}
              </td>
              <td className="type-data py-2.5 pr-4 text-ink-2">{s.kind}</td>
              <td className="py-2.5 pr-4">{s.championshipHint ? <ChampionshipBadge code={s.championshipHint} /> : <span className="type-meta">Mixed</span>}</td>
              <td className="py-2.5 pr-4 text-xs text-ink-2">{s.licenceNote ?? "Headline + excerpt + link to original"}</td>
              <td className="type-data py-2.5 text-ink-2">{s.lastFetchedAt ? formatDate(s.lastFetchedAt.toISOString()) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function SyncStatus() {
  await connection();
  let rows: { provider: string; job: string; lastOkAt: Date | null; lastRunAt: Date | null; lastError: string | null }[];
  try {
    rows = await db.providerSync.findMany({
      orderBy: [{ provider: "asc" }, { job: "asc" }],
      select: { provider: true, job: true, lastOkAt: true, lastRunAt: true, lastError: true },
    });
  } catch (e) {
    logger.error("data-sources.sync failed", { err: String(e) });
    return <ErrorState title="Sync status unavailable" />;
  }
  if (!rows.length) return <EmptyState title="No syncs recorded yet" description="Sync jobs record their last run here once the worker has run." />;
  return (
    <ul className="divide-y-2 divide-dashed divide-line rounded-[22px] border-[2.5px] border-line-strong bg-surface-1 px-4 shadow-sticker">
      {rows.map((r) => (
        <li key={`${r.provider}:${r.job}`} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-sm">
          <span className="type-data text-ink-1">
            {r.provider} · {r.job}
          </span>
          <span className="type-meta">
            Last success {r.lastOkAt ? formatDate(r.lastOkAt.toISOString()) : "never"}
            {r.lastError && <span className="ml-2 text-warn">· last run failed</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
