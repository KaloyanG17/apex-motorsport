import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui";

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-2 pb-6 pt-10">
      <p className="-rotate-2 self-start font-script text-2xl font-bold text-accent md:text-3xl">{eyebrow}</p>
      <h1 className="type-hero text-ink-1 [text-shadow:-3px_3px_0_var(--color-sun)]">{title}</h1>
      {children && <div className="max-w-prose text-sm text-ink-2">{children}</div>}
    </header>
  );
}

export function GridSkeleton({ count = 8, className = "h-44" }: { count?: number; className?: string }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={`rounded-[22px] ${className}`} />
      ))}
    </div>
  );
}

export function RowsSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div className="mt-6 flex flex-col gap-px" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-11" />
      ))}
    </div>
  );
}
