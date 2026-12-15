import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { CHAMPIONSHIPS, type ChampionshipCode } from "@/contracts/common";
import { cn } from "@/lib/utils";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function one(v: string | string[] | undefined): string | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

export function parseChampionship(v: string | null): ChampionshipCode {
  return (CHAMPIONSHIPS as readonly string[]).includes(v ?? "") ? (v as ChampionshipCode) : "F1";
}

export function parseSeason(v: string | null): number | undefined {
  const n = Number(v);
  return Number.isInteger(n) && n > 1949 && n < 2100 ? n : undefined;
}

export function ExperienceHeader({ eyebrow, title, intro, back = true }: { eyebrow: string; title: string; intro: ReactNode; back?: boolean }) {
  return (
    <header className="mb-6 border-b border-line pb-5">
      {back && (
        <Link href="/experience" className="mb-3 inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-ink-3 hover:text-ink-1">
          <ChevronLeft className="h-3 w-3" aria-hidden /> 3D Experience
        </Link>
      )}
      <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-accent">{eyebrow}</p>
      <h1 className="mt-1 font-display text-3xl font-bold uppercase italic leading-none tracking-tight text-ink-1 md:text-5xl">{title}</h1>
      <div className="mt-3 max-w-2xl text-sm text-ink-2">{intro}</div>
    </header>
  );
}

const chip = (active: boolean) =>
  cn(
    "inline-flex h-8 items-center px-3 font-mono text-[11px] uppercase tracking-wider transition-colors",
    active ? "bg-surface-3 text-ink-1 shadow-[inset_0_-2px_0_var(--color-accent)]" : "text-ink-2 hover:bg-surface-2 hover:text-ink-1",
  );

/** Championship + season filter as plain links (shareable URLs, no client JS). */
export function ChampionshipSeasonFilter({
  basePath,
  championship,
  season,
  seasons,
}: {
  basePath: string;
  championship: ChampionshipCode;
  season: number | undefined;
  seasons: number[];
}) {
  const href = (c: ChampionshipCode, s?: number) => `${basePath}?c=${c}${s ? `&season=${s}` : ""}`;
  return (
    <nav aria-label="Filter" className="mb-5 flex flex-wrap items-center gap-3">
      <div className="flex border border-line" role="list" aria-label="Championship">
        {CHAMPIONSHIPS.map((c) => (
          <Link key={c} role="listitem" href={href(c)} aria-current={c === championship ? "page" : undefined} className={chip(c === championship)}>
            {c}
          </Link>
        ))}
      </div>
      {seasons.length > 0 && (
        <div className="flex max-w-full overflow-x-auto border border-line [scrollbar-width:none]" role="list" aria-label="Season">
          {seasons.slice(0, 8).map((s) => (
            <Link key={s} role="listitem" href={href(championship, s)} aria-current={s === season ? "page" : undefined} className={chip(s === season)}>
              {s}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}

export function PageFrame({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 md:py-12">{children}</div>;
}
