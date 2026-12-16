import type { CSSProperties, ReactNode } from "react";
import { Cloud } from "@/components/decor/clouds";
import { cn } from "@/lib/utils";

/**
 * Poster-style hero for detail pages (driver, team, race, championship, article).
 * A big sky sticker with a band in the entity colour on top, drifting clouds and an optional
 * giant watermark (car number, round number…). `media` sits on the right (headshot, car, flag).
 */
export function DetailHero({
  color,
  eyebrow,
  script,
  title,
  watermark,
  media,
  children,
  className,
  labelledBy,
}: {
  /** team / championship colour for the top band and watermark */
  color?: string | null;
  /** chips row above the title (badges, team link…) */
  eyebrow?: ReactNode;
  /** small hand-written line above the title */
  script?: ReactNode;
  title: ReactNode;
  watermark?: ReactNode;
  media?: ReactNode;
  /** meta row / actions under the title */
  children?: ReactNode;
  className?: string;
  labelledBy?: string;
}) {
  const band = color ?? "var(--color-accent)";
  return (
    <div className="page-container pt-6 md:pt-8">
      <header
        aria-labelledby={labelledBy}
        className={cn(
          "relative isolate overflow-hidden rounded-[32px] border-[2.5px] border-line-strong shadow-[var(--shadow-sticker-lg)]",
          "bg-[linear-gradient(180deg,#9fdcff_0%,#d6f1ff_60%,#fff6e5_100%)] text-[#101421]",
          className,
        )}
        style={{ "--hero": band } as CSSProperties}
      >
        <span aria-hidden className="absolute inset-x-0 top-0 h-3 border-b-[2.5px] border-line-strong" style={{ backgroundColor: band }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <Cloud className="absolute top-10 right-[8%] hidden w-36 md:block" />
          <Cloud className="absolute top-5 right-[30%] hidden w-24 opacity-80 xl:block" />
        </div>
        {watermark != null && watermark !== "" && (
          <span
            aria-hidden
            className="font-poster pointer-events-none absolute -bottom-8 right-4 -z-10 select-none text-[13rem] leading-none opacity-20 md:text-[19rem]"
            style={{ color: band, WebkitTextStroke: "3px #101421" }}
          >
            {watermark}
          </span>
        )}
        <div className={cn("relative grid gap-6 px-5 pt-10 md:px-10", media ? "md:grid-cols-[1fr_auto]" : "pb-10")}>
          <div className={cn("flex min-w-0 flex-col gap-3", media && "pb-10")}>
            {eyebrow && <div className="flex flex-wrap items-center gap-2 text-sm font-bold">{eyebrow}</div>}
            {script && <p className="-rotate-2 self-start font-script text-2xl font-bold text-accent md:text-3xl">{script}</p>}
            <h1 id={labelledBy} className="type-hero text-[#101421] [text-shadow:-3px_3px_0_#fff]">
              {title}
            </h1>
            {children && <div className="mt-1 flex flex-wrap items-center gap-3">{children}</div>}
          </div>
          {media && <div className="flex items-end justify-center self-end">{media}</div>}
        </div>
      </header>
    </div>
  );
}

/** Pill for the hero meta row (car number, code, dates…). */
export function HeroPill({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border-2 border-line-strong bg-white px-3 py-1 text-sm font-bold text-[#101421] shadow-sticker-sm",
        className,
      )}
      style={style}
    >
      {children}
    </span>
  );
}

/** Sticker side panel with a coloured title tab — for "Key facts", "Links", "Upcoming sessions". */
export function SidePanel({
  id,
  title,
  tone = "bg-sun",
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  tone?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("sticker overflow-hidden", className)}>
      <h2 id={id} className={cn("border-b-2 border-line-strong px-4 py-2.5 font-display text-lg uppercase leading-none text-[#101421]", tone)}>
        {title}
      </h2>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Definition list styled as dashed rows inside a SidePanel. */
export function FactList({ rows }: { rows: ReadonlyArray<readonly [string, ReactNode]> }) {
  return (
    <dl className="divide-y-2 divide-dashed divide-line text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <dt className="font-semibold text-ink-3">{k}</dt>
          <dd className="text-right font-bold text-ink-1">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
