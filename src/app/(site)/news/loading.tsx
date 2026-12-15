import { Skeleton } from "@/components/ui";
import { FeedSkeleton } from "@/features/news/components/news-explorer";

export default function NewsLoading() {
  return (
    <div className="page-container pb-16 pt-6 md:pt-10" aria-busy="true" aria-label="Loading news">
      <div className="mb-4 border-b border-line pb-5">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="mt-3 h-12 w-48" />
      </div>
      <FeedSkeleton />
    </div>
  );
}
