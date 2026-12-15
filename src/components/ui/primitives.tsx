/**
 * SHARED UI PRIMITIVES — props are a contract; visual styling is owned by the UI/UX agent.
 * Server-component safe (no hooks). Interactive primitives live in separate "use client" files
 * (see src/components/ui/index.ts for the full catalogue and DESIGN.md for usage).
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { ChampionshipCode, Provenance } from "@/contracts/common";

const champClass: Record<ChampionshipCode, string> = {
  F1: "bg-f1 text-white",
  F2: "bg-f2 text-surface-0",
  F3: "bg-f3 text-surface-0",
};

/** Championship identifier: slanted broadcast tab in the series colour. */
export function ChampionshipBadge({ code, className }: { code: ChampionshipCode; className?: string }) {
  return (
    <span
      role="img"
      className={cn(
        "slant-r inline-flex h-5 shrink-0 items-center pl-1.5 font-display text-[12px] font-extrabold italic leading-none tracking-wide [font-variation-settings:'wdth'_80]",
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
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-sm border border-fixture/50 bg-fixture/10 px-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-fixture",
        className,
      )}
      title="Development fixture — not real data"
    >
      <span aria-hidden className="size-1.5 rotate-45 bg-fixture" />
      Dev fixture
    </span>
  );
}

/** Shows source + last updated time, and the fixture badge when applicable. */
export function ProvenanceNote({ provenance, className }: { provenance: Provenance; className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-ink-3", className)}>
      {provenance.isFixture && <FixtureBadge />}
      <span>
        <span className="uppercase tracking-[0.12em]">Source</span> <span className="text-ink-2">{provenance.source}</span>
      </span>
      {provenance.updatedAt && (
        <span>
          <span aria-hidden>· </span>
          <span className="uppercase tracking-[0.12em]">Updated</span>{" "}
          <time dateTime={provenance.updatedAt} className="tabular text-ink-2">
            {new Date(provenance.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC
          </time>
        </span>
      )}
    </p>
  );
}

/** Static label/tag. `color` adds a team-colour bar. For removable filters use <Chip>. */
export function Tag({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-sm border border-line bg-surface-2 px-2 text-xs font-medium text-ink-2",
        color && "pl-1.5",
        className,
      )}
    >
      {color && <span className="h-3 w-[3px] shrink-0" style={{ backgroundColor: color }} aria-hidden />}
      {children}
    </span>
  );
}

/** Section heading with eyebrow, accent tick and an optional action slot (e.g. "All news →"). */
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
    <div className={cn("mb-5 flex items-end justify-between gap-4 border-b border-line pb-3", className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">
            <span aria-hidden className="h-px w-4 bg-accent" />
            {eyebrow}
          </p>
        )}
        <h2 className="font-display text-2xl font-extrabold uppercase italic leading-none tracking-tight text-ink-1 [font-variation-settings:'wdth'_78] md:text-[2rem]">
          {title}
        </h2>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Loading placeholder. A slow sheen (not a pulse) reads as "fetching" without flashing. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-sm bg-surface-2",
        "after:absolute after:inset-0 after:animate-sweep after:bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.04),transparent)]",
        className,
      )}
      aria-hidden
    />
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-sm border border-dashed border-line-strong px-6 py-10">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">No results</p>
      <p className="font-display text-xl font-bold uppercase italic leading-tight text-ink-1 [font-variation-settings:'wdth'_80]">
        {title}
      </p>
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
    <div role="alert" className="flex flex-col items-start gap-2 rounded-sm border border-warn/40 bg-warn/[0.04] px-6 py-8 team-bar [--team:var(--color-warn)]">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-warn">Error</p>
      <p className="font-display text-xl font-bold uppercase italic leading-tight text-ink-1 [font-variation-settings:'wdth'_80]">
        {title}
      </p>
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
    <div className={cn("hatch rounded-sm border border-line", compact ? "px-4 py-4" : "px-6 py-8")}>
      <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">
        <span aria-hidden className="size-1.5 bg-ink-3" />
        Data unavailable
      </p>
      <p
        className={cn(
          "mt-1.5 font-display font-bold uppercase italic leading-tight text-ink-1 [font-variation-settings:'wdth'_80]",
          compact ? "text-base" : "text-xl",
        )}
      >
        {what}
      </p>
      <p className={cn("mt-2 max-w-prose text-ink-2", compact ? "text-xs" : "text-sm")}>{reason}</p>
      {lastUpdated && <p className="mt-3 font-mono text-[11px] text-ink-3">Last updated {lastUpdated}</p>}
    </div>
  );
}
