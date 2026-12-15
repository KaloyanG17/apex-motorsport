import Link from "next/link";
import { CHAMPIONSHIPS, type ChampionshipCode } from "@/contracts/common";
import { cn } from "@/lib/utils";

/** Championship tabs + season links (plain links: shareable URL state, no client JS). */
export function SeriesNav({
  basePath,
  championship,
  seasons,
  season,
  extra,
  pathFor,
}: {
  basePath: string;
  championship: ChampionshipCode;
  seasons?: number[];
  season?: number;
  extra?: Record<string, string>;
  /** per-championship path (e.g. /championships/F2); default basePath + ?c= */
  pathFor?: (c: ChampionshipCode) => string;
}) {
  const href = (c: ChampionshipCode, s?: number) => {
    const p = new URLSearchParams({ c, ...(s ? { season: String(s) } : {}), ...extra });
    if (pathFor) return `${pathFor(c)}${s ? `?season=${s}` : ""}`;
    return `${basePath}?${p.toString()}`;
  };
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line">
      <nav aria-label="Championship" className="flex gap-1">
        {CHAMPIONSHIPS.map((c) => (
          <Link
            key={c}
            href={href(c)}
            aria-current={c === championship ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 font-display text-sm font-bold italic tracking-wide transition-colors",
              c === championship ? "border-accent text-ink-1" : "border-transparent text-ink-3 hover:text-ink-1",
            )}
          >
            {c === "F1" ? "Formula 1" : c === "F2" ? "Formula 2" : "Formula 3"}
          </Link>
        ))}
      </nav>
      {seasons && seasons.length > 1 && (
        <nav aria-label="Season" className="flex items-center gap-1 pb-2">
          <span className="type-eyebrow mr-2">Season</span>
          {seasons.map((s) => (
            <Link
              key={s}
              href={href(championship, s)}
              aria-current={s === season ? "page" : undefined}
              className={cn(
                "border px-2.5 py-1 font-mono text-xs tabular transition-colors",
                s === season ? "border-line-strong bg-surface-3 text-ink-1" : "border-line text-ink-3 hover:text-ink-1",
              )}
            >
              {s}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
