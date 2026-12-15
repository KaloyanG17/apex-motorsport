import type { ReactNode } from "react";
import { UnavailableState } from "@/components/ui/primitives";

/** Dense in-panel variant — delegates to the shared `UnavailableState compact`. */
export function CompactUnavailable({ what, reason, className }: { what: string; reason: string; className?: string }) {
  return (
    <div className={className}>
      <UnavailableState compact what={what} reason={reason} />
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
