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
    <div className="flex flex-wrap items-center justify-between gap-4">
      <nav aria-label="Championship" className="flex flex-wrap gap-2">
        {CHAMPIONSHIPS.map((c) => (
          <Link
            key={c}
            href={href(c)}
            aria-current={c === championship ? "page" : undefined}
            className={cn(
              "inline-flex h-11 items-center rounded-full border-2 border-line-strong px-5 font-display text-[15px] transition-[transform,box-shadow] duration-200 ease-[var(--ease-bounce)]",
              c === championship
                ? cn(c === "F1" ? "bg-f1 text-white" : c === "F2" ? "bg-f2 text-[#101421]" : "bg-f3 text-[#101421]", "shadow-[-3px_3px_0_0_var(--color-line-strong)]")
                : "bg-surface-1 text-ink-2 hover:-translate-y-0.5 hover:text-ink-1",
            )}
          >
            {c === "F1" ? "Formula 1" : c === "F2" ? "Formula 2" : "Formula 3"}
          </Link>
        ))}
      </nav>
      {seasons && seasons.length > 1 && (
        <nav aria-label="Season" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-script text-xl font-bold text-ink-2">season</span>
          {seasons.map((s) => (
            <Link
              key={s}
              href={href(championship, s)}
              aria-current={s === season ? "page" : undefined}
              className={cn(
                "rounded-full border-2 px-3 py-1 text-xs font-extrabold tabular transition-colors",
                s === season ? "border-line-strong bg-[#101421] text-white" : "border-line text-ink-3 hover:border-line-strong hover:text-ink-1",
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
