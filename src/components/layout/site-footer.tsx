import Link from "next/link";
import { NAV_SECTIONS } from "./nav-config";
import { Wordmark } from "./wordmark";

const SOURCES = [
  { name: "Jolpica F1 API", href: "https://github.com/jolpica/jolpica-f1", note: "F1 calendar, results, standings (Ergast successor)" },
  { name: "OpenF1", href: "https://openf1.org", note: "F1 sessions, timing & telemetry" },
  { name: "Publisher RSS feeds", href: "/about/data-sources#news", note: "Headlines & excerpts, linked to source" },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-surface-1">
      <div className="page-container grid gap-10 py-12 md:grid-cols-12">
        <div className="md:col-span-4">
          <Wordmark />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-2">
            News, data and 3D for Formula 1, Formula 2 and Formula 3 — every number labelled with where it came from.
          </p>
        </div>

        <nav aria-label="Footer" className="md:col-span-3">
          <p className="mb-3 font-mono text-[10px] tracking-[0.2em] text-ink-3 uppercase">Sections</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            {NAV_SECTIONS.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="text-ink-2 hover:text-ink-1">
                  {s.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/search" className="text-ink-2 hover:text-ink-1">
                Search
              </Link>
            </li>
          </ul>
        </nav>

        <div className="md:col-span-5">
          <p className="mb-3 font-mono text-[10px] tracking-[0.2em] text-ink-3 uppercase">Data sources</p>
          <ul className="divide-y divide-line border-y border-line">
            {SOURCES.map((s) => (
              <li key={s.name} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                {s.href.startsWith("http") ? (
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-ink-1 hover:underline">
                    {s.name}
                  </a>
                ) : (
                  <Link href={s.href} className="text-ink-1 hover:underline">
                    {s.name}
                  </Link>
                )}
                <span className="text-right font-mono text-[11px] text-ink-3">{s.note}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/about/data-sources"
            className="mt-3 inline-block font-mono text-[11px] tracking-[0.15em] text-ink-2 uppercase underline-offset-4 hover:text-ink-1 hover:underline"
          >
            All sources, licences &amp; fixtures →
          </Link>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="page-container py-5 text-[11px] leading-relaxed text-ink-3">
          Apex Motorsport is an independent fan platform. Not affiliated with, endorsed by or connected to Formula 1,
          the FIA, Formula One Management, FIA Formula 2, FIA Formula 3 or any team. F1, FORMULA ONE, FORMULA 1, FIA
          FORMULA 2 and FIA FORMULA 3 and related marks are trademarks of their respective owners. News content belongs
          to its publishers and links to the original article. 3D cars and helmets are representative models, not
          official designs.
        </p>
      </div>
    </footer>
  );
}
