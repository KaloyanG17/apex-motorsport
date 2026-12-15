/**
 * SHARED UI PRIMITIVES — props are a contract; visual styling is owned by the UI/UX agent.
 * Server-component safe (no hooks). Interactive variants live in separate "use client" files.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { ChampionshipCode, Provenance } from "@/contracts/common";

const champClass: Record<ChampionshipCode, string> = {
  F1: "bg-f1 text-white",
  F2: "bg-f2 text-white",
  F3: "bg-f3 text-black",
};

export function ChampionshipBadge({ code, className }: { code: ChampionshipCode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center px-1.5 font-display text-[11px] font-bold tracking-wider italic",
        champClass[code],
        className,
      )}
      aria-label={`Formula ${code.slice(1)}`}
    >
      {code}
    </span>
  );
}

/** MUST be shown next to any data where provenance.isFixture === true. */
export function FixtureBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 border border-fixture/50 bg-fixture/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-fixture",
        className,
      )}
      title="Development fixture — not real data"
    >
      Dev fixture
    </span>
  );
}

/** Shows source + last updated time, and the fixture badge when applicable. */
export function ProvenanceNote({ provenance, className }: { provenance: Provenance; className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-3", className)}>
      {provenance.isFixture && <FixtureBadge />}
      <span>Source: {provenance.source}</span>
      {provenance.updatedAt && (
        <span>
          · Updated{" "}
          <time dateTime={provenance.updatedAt}>
            {new Date(provenance.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC
          </time>
        </span>
      )}
    </p>
  );
}

export function Tag({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 border border-line bg-surface-2 px-2 py-0.5 text-xs text-ink-2",
        className,
      )}
    >
      {color && <span className="h-2.5 w-0.5" style={{ backgroundColor: color }} aria-hidden />}
      {children}
    </span>
  );
}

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
    <div className={cn("mb-4 flex items-end justify-between gap-4 border-b border-line pb-3", className)}>
      <div>
        {eyebrow && <p className="mb-1 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">{eyebrow}</p>}
        <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink-1 md:text-2xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse bg-surface-2", className)} aria-hidden />;
}

export function EmptyState({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 border border-dashed border-line px-6 py-10">
      <p className="font-display text-lg font-semibold uppercase text-ink-1">{title}</p>
      {description && <div className="max-w-prose text-sm text-ink-2">{description}</div>}
      {action}
    </div>
  );
}

export function ErrorState({ title = "Couldn't load this", description, action }: { title?: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-2 border border-warn/40 bg-warn/5 px-6 py-8">
      <p className="font-display text-lg font-semibold uppercase text-warn">{title}</p>
      {description && <div className="max-w-prose text-sm text-ink-2">{description}</div>}
      {action}
    </div>
  );
}

/** For features whose data provider is not configured/available. Never fake the data instead. */
export function UnavailableState({ what, reason, lastUpdated }: { what: string; reason: string; lastUpdated?: string | null }) {
  return (
    <div className="border border-line bg-surface-1 px-6 py-8">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">Data unavailable</p>
      <p className="mt-1 font-display text-lg font-semibold uppercase text-ink-1">{what}</p>
      <p className="mt-2 max-w-prose text-sm text-ink-2">{reason}</p>
      {lastUpdated && <p className="mt-2 font-mono text-[11px] text-ink-3">Last updated {lastUpdated}</p>}
    </div>
  );
}
