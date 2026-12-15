import Link from "next/link";
import { EmptyState, buttonVariants } from "@/components/ui";

export default function ArticleNotFound() {
  return (
    <div className="page-container py-12">
      <EmptyState
        title="Story not found"
        description="This article may have been removed by its publisher or merged into an earlier report."
        action={
          <Link href="/news" className={buttonVariants({ variant: "secondary" })}>
            Back to news
          </Link>
        }
      />
    </div>
  );
}
