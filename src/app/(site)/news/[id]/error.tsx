"use client";

import Link from "next/link";
import { Button, ErrorState, buttonVariants } from "@/components/ui";

export default function ArticleError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="page-container py-12">
      <ErrorState
        title="Couldn't load this story"
        description="Something went wrong fetching the article. Try again, or browse the latest news."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => retry()}>
              Try again
            </Button>
            <Link href="/news" className={buttonVariants({ variant: "ghost" })}>
              All news
            </Link>
          </div>
        }
      />
    </div>
  );
}
