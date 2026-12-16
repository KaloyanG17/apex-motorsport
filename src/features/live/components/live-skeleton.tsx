import { Skeleton } from "@/components/ui/primitives";

export function LiveSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading live timing">
      <div className="border-b border-line pb-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-3 h-10 w-2/3 max-w-xl" />
        <Skeleton className="mt-3 h-4 w-1/2 max-w-md" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-1 rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm p-3">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-7 w-full" />
          ))}
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    </div>
  );
}
