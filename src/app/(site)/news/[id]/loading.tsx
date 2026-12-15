import { Skeleton } from "@/components/ui";

export default function ArticleLoading() {
  return (
    <div className="page-container pb-16 pt-6 md:pt-8" aria-busy="true" aria-label="Loading article">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-6 h-10 w-full max-w-3xl" />
      <Skeleton className="mt-2 h-10 w-2/3 max-w-2xl" />
      <Skeleton className="mt-6 aspect-video w-full max-w-4xl" />
    </div>
  );
}
