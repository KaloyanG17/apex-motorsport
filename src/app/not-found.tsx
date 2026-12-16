import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = { title: "Page not found" };

/** Root 404 (unmatched URLs and notFound() outside nested boundaries). Renders the site chrome itself. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex flex-1 items-center">
        <div className="page-container grid gap-10 py-20 md:grid-cols-12">
          <div className="md:col-span-7">
            <p className="type-eyebrow mb-4">Error 404 · Off track</p>
            <p aria-hidden className="type-number text-[clamp(6rem,18vw,14rem)] text-ink-1/10">
              DNF
            </p>
            <h1 className="type-h1 -mt-6 text-ink-1">This page has left the circuit</h1>
            <p className="type-body mt-4 max-w-lg text-ink-2">
              The link may be out of date, or the driver, team or race you&apos;re after isn&apos;t in our data yet.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/" className="inline-flex h-10 items-center bg-accent px-4 font-display text-sm font-semibold tracking-wide text-accent-ink uppercase hover:bg-accent/90">
                Back to home
              </Link>
              <Link href="/search" className="inline-flex h-10 items-center rounded-full border-2 border-line-strong bg-white px-5 shadow-sticker-sm font-display text-sm tracking-wide text-ink-1 uppercase hover:bg-surface-2">
                Search
              </Link>
            </div>
          </div>
          <nav aria-label="Popular sections" className="md:col-span-4 md:col-start-9">
            <p className="type-eyebrow mb-3">Pit lane exits</p>
            <ul className="divide-y-2 divide-dashed divide-line rounded-[22px] border-[2.5px] border-line-strong bg-surface-1 px-4 shadow-sticker">
              {[
                ["/news", "Latest news"],
                ["/drivers", "Drivers"],
                ["/races", "Race calendar"],
                ["/championships", "Standings"],
              ].map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="flex justify-between py-3 font-display font-semibold text-ink-2 uppercase hover:text-ink-1">
                    {label} <span aria-hidden>→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
