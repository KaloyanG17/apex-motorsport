/**
 * SHARED UI PRIMITIVES — props are a contract; visual styling follows the "Paddock Pop" direction (DESIGN.md).
 * Server-component safe (no hooks). Interactive primitives live in separate "use client" files.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { ChampionshipCode, Provenance } from "@/contracts/common";

const champClass: Record<ChampionshipCode, string> = {
  F1: "bg-f1 text-white",
  F2: "bg-f2 text-[#101421]",
  F3: "bg-f3 text-[#101421]",
};

/** Championship identifier: a chunky outlined sticker in the series colour. */
export function ChampionshipBadge({ code, className }: { code: ChampionshipCode; className?: string }) {
  return (
    <span
      role="img"
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-full border-2 border-[#101421] px-2 font-display text-[12px] leading-none tracking-wide shadow-[-2px_2px_0_0_#101421]",
        champClass[code],
        className,
      )}
      aria-label={`Formula ${code.slice(1)}`}
    >
      <span aria-hidden>{code}</span>
    </span>
  );
}

/** MUST be shown next to any data where provenance.isFixture === true. */
export function FixtureBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border-2 border-dashed border-fixture bg-fixture/10 px-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-fixture",
        className,
      )}
      title="Development fixture — not real data"
    >
      <span aria-hidden className="size-1.5 rounded-full bg-fixture" />
      Dev fixture
    </span>
  );
}

/** Shows source + last updated time, and the fixture badge when applicable. */
export function ProvenanceNote({ provenance, className }: { provenance: Provenance; className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-ink-3", className)}>
      {provenance.isFixture && <FixtureBadge />}
      <span>
        <span className="uppercase tracking-[0.1em]">Source</span> <span className="text-ink-2">{provenance.source}</span>
      </span>
      {provenance.updatedAt && (
        <span>
          <span aria-hidden>· </span>
          <span className="uppercase tracking-[0.1em]">Updated</span>{" "}
          <time dateTime={provenance.updatedAt} className="tabular text-ink-2">
            {new Date(provenance.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC
          </time>
        </span>
      )}
    </p>
  );
}

/** Static label/tag pill. `color` adds a team-colour dot. For removable filters use <Chip>. */
export function Tag({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border-2 border-line-strong bg-surface-1 px-2.5 text-xs font-bold text-ink-1",
        className,
      )}
    >
      {color && <span className="size-2.5 shrink-0 rounded-full border border-line-strong" style={{ backgroundColor: color }} aria-hidden />}
      {children}
    </span>
  );
}

/** Section heading: script eyebrow, chunky display title, optional action slot (e.g. "All news →"). */
export function SectionHeader({
  eyebrow,
  title,
  action,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="mb-0.5 font-script text-xl font-bold leading-none text-accent md:text-2xl">{eyebrow}</p>}
        <h2 className="font-display text-[1.75rem] uppercase leading-none text-ink-1 md:text-[2.25rem]">{title}</h2>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Loading placeholder with a soft sheen. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-md bg-surface-2",
        "after:absolute after:inset-0 after:animate-sweep after:bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.5),transparent)]",
        className,
      )}
      aria-hidden
    />
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border-[2.5px] border-dashed border-line-strong bg-surface-1 px-6 py-10">
      <p className="font-script text-xl font-bold leading-none text-accent">Nothing here yet</p>
      <p className="font-display text-xl uppercase leading-tight text-ink-1">{title}</p>
      {description && <div className="max-w-prose text-sm text-ink-2">{description}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Couldn't load this",
  description,
  action,
}: {
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div role="alert" className="sticker flex flex-col items-start gap-2 !bg-[#fff1e6] px-6 py-8">
      <p className="font-script text-xl font-bold leading-none text-danger">Oops — red flag</p>
      <p className="font-display text-xl uppercase leading-tight text-ink-1">{title}</p>
      {description && <div className="max-w-prose text-sm text-ink-2">{description}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** For features whose data provider is not configured/available. Never fake the data instead. */
export function UnavailableState({
  what,
  reason,
  lastUpdated,
  compact = false,
}: {
  what: string;
  reason: string;
  lastUpdated?: string | null;
  /** Smaller padding/type for dense dashboard tiles. */
  compact?: boolean;
}) {
  return (
    <div className={cn("hatch rounded-lg border-[2.5px] border-line-strong", compact ? "px-4 py-4" : "px-6 py-8")}>
      <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink-3">
        <span aria-hidden className="size-2 rounded-full border-2 border-ink-3" />
        Data unavailable
      </p>
      <p className={cn("mt-1.5 font-display uppercase leading-tight text-ink-1", compact ? "text-base" : "text-xl")}>{what}</p>
      <p className={cn("mt-2 max-w-prose font-medium text-ink-2", compact ? "text-xs" : "text-sm")}>{reason}</p>
      {lastUpdated && <p className="mt-3 text-[12px] font-semibold text-ink-3">Last updated {lastUpdated}</p>}
    </div>
  );
}
