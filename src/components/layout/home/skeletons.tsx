import { Skeleton } from "@/components/ui/primitives";

export function HeroSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-12" aria-busy="true" aria-label="Loading top stories">
      <Skeleton className="aspect-[16/10] rounded-[28px] lg:col-span-8 lg:aspect-[16/9]" />
      <div className="space-y-4 lg:col-span-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="space-y-2 border-b border-line pb-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WeekendSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-6 md:grid-cols-3" aria-busy="true" aria-label="Loading race weekends">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="theme-day sticker space-y-3 p-5">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <div className="space-y-2 pt-3">
            {Array.from({ length: 5 }).map((__, j) => (
              <Skeleton key={j} className="h-5 w-full" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 6, thumbs = false }: { rows?: number; thumbs?: boolean }) {
  return (
    <div className="divide-y divide-line" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4 py-4">
          {thumbs && <Skeleton className="aspect-[3/2] w-32 shrink-0 md:w-44" />}
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div className="space-y-1.5" aria-busy="true" aria-label="Loading standings">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-7 w-full" />
      ))}
    </div>
  );
}

export function StripSkeleton() {
  return (
    <div className="flex gap-3 overflow-hidden" aria-busy="true" aria-label="Loading calendar">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-40 w-60 shrink-0 rounded-[22px]" />
      ))}
    </div>
  );
}
