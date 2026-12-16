import Link from "next/link";
import { NAV_SECTIONS } from "./nav-config";
import { CloudEdge } from "@/components/decor/clouds";
import { CheckeredFlag, Floaty, RaceCar, Star } from "@/components/decor/doodles";
import { Wordmark } from "./wordmark";

const SOURCES = [
  { name: "Jolpica F1 API", href: "https://github.com/jolpica/jolpica-f1", note: "F1 calendar, results, standings (Ergast successor)" },
  { name: "OpenF1", href: "https://openf1.org", note: "F1 sessions, timing & telemetry" },
  { name: "Publisher RSS feeds", href: "/about/data-sources#news", note: "Headlines & excerpts, linked to source" },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-24">
      <CloudEdge fill="#0b1233" className="-mb-px" />
      <div className="starry theme-night relative overflow-hidden">
      <Floaty className="top-10 right-[6%] hidden w-14 md:block" rot={6}>
        <Star />
      </Floaty>
      <Floaty className="top-40 left-[46%] hidden w-8 lg:block" delay={1.2} rot={-8}>
        <Star fill="#9fdcff" />
      </Floaty>
      <Floaty className="right-[12%] bottom-28 hidden w-16 lg:block" delay={0.6}>
        <CheckeredFlag className="w-full" />
      </Floaty>
      <div className="page-container relative grid gap-10 pt-6 pb-12 md:grid-cols-12">
        <div className="md:col-span-4">
          <Wordmark />
          <p className="mt-5 max-w-sm font-display text-2xl leading-tight text-ink-1">
            Every story, every lap — <span className="text-sun">all in one paddock.</span>
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-2">
            News, data and 3D for Formula 1, Formula 2 and Formula 3 — every number labelled with where it came from.
          </p>
        </div>

        <nav aria-label="Footer" className="md:col-span-3">
          <p className="mb-3 font-script text-2xl font-bold text-sun">Sections</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            {NAV_SECTIONS.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="font-semibold text-ink-2 hover:text-sun">
                  {s.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/search" className="font-semibold text-ink-2 hover:text-sun">
                Search
              </Link>
            </li>
          </ul>
        </nav>

        <div className="md:col-span-5">
          <p className="mb-3 font-script text-2xl font-bold text-sun">Data sources</p>
          <ul className="theme-day sticker divide-y-2 divide-line overflow-hidden px-4">
            {SOURCES.map((s) => (
              <li key={s.name} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                {s.href.startsWith("http") ? (
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="font-bold text-ink-1 underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">
                    {s.name}
                  </a>
                ) : (
                  <Link href={s.href} className="font-bold text-ink-1 underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">
                    {s.name}
                  </Link>
                )}
                <span className="text-right text-[12px] font-medium text-ink-3">{s.note}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/about/data-sources"
            className="mt-4 inline-block text-sm font-bold text-sun underline decoration-2 underline-offset-4 hover:text-white"
          >
            All sources, licences &amp; fixtures →
          </Link>
        </div>
      </div>
      <div className="page-container relative">
        <RaceCar className="absolute -top-14 left-[var(--page-gutter)] hidden w-44 md:block" body="#3aa8f5" accent="#fdc902" number="27" />
      </div>
      <div className="relative border-t-2 border-line">
        <p className="page-container py-6 text-[12px] leading-relaxed text-ink-3">
          Apex Motorsport is an independent fan platform. Not affiliated with, endorsed by or connected to Formula 1,
          the FIA, Formula One Management, FIA Formula 2, FIA Formula 3 or any team. F1, FORMULA ONE, FORMULA 1, FIA
          FORMULA 2 and FIA FORMULA 3 and related marks are trademarks of their respective owners. News content belongs
          to its publishers and links to the original article. 3D cars and helmets are representative models, not
          official designs.
        </p>
      </div>
      </div>
    </footer>
  );
}
