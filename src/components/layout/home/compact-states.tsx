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
    <div role="alert" className="sticker-sm !bg-[#fff1e6] px-4 py-4">
      <p className="font-script text-lg font-bold text-danger">Couldn&apos;t load</p>
      <p className="mt-1 font-display text-base text-ink-1 uppercase">{what}</p>
      {children && <div className="mt-1 text-xs text-ink-2">{children}</div>}
    </div>
  );
}

export function CompactEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-[14px] border-2 border-dashed border-line-strong bg-surface-1 px-4 py-4">
      <p className="font-display text-base text-ink-1 uppercase">{title}</p>
      {children && <div className="mt-1 text-xs leading-relaxed text-ink-2">{children}</div>}
    </div>
  );
}
