import { Skeleton } from "@/components/ui/primitives";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8 md:py-14" aria-busy aria-label="Loading account">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="mt-10 h-80 w-full" />
    </div>
  );
}
