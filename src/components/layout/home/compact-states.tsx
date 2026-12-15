import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Dense in-panel variant of UnavailableState (requested upstream as `UnavailableState compact`). */
export function CompactUnavailable({ what, reason, className }: { what: string; reason: string; className?: string }) {
  return (
    <div className={cn("hatch border border-line px-4 py-4", className)}>
      <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-ink-3 uppercase">
        <span aria-hidden className="size-1.5 bg-ink-3" />
        Data unavailable
      </p>
      <p className="mt-1 font-display text-base font-bold text-ink-1 uppercase italic stretch-condensed">{what}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-2">{reason}</p>
    </div>
  );
}

export function CompactError({ what, children }: { what: string; children?: ReactNode }) {
  return (
    <div role="alert" className="team-bar border border-warn/40 bg-warn/[0.04] px-4 py-4 [--team:var(--color-warn)]">
      <p className="font-mono text-[10px] tracking-[0.2em] text-warn uppercase">Couldn&apos;t load</p>
      <p className="mt-1 font-display text-base font-bold text-ink-1 uppercase italic stretch-condensed">{what}</p>
      {children && <div className="mt-1 text-xs text-ink-2">{children}</div>}
    </div>
  );
}

export function CompactEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border border-dashed border-line-strong px-4 py-4">
      <p className="font-display text-base font-bold text-ink-1 uppercase italic stretch-condensed">{title}</p>
      {children && <div className="mt-1 text-xs leading-relaxed text-ink-2">{children}</div>}
    </div>
  );
}
