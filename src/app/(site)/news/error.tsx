"use client";

import Link from "next/link";
import { Button, ErrorState, buttonVariants } from "@/components/ui";

export default function NewsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="page-container py-12">
      <ErrorState
        title="The newsroom is unavailable"
        description="We couldn't load news right now. This is usually temporary."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => retry()}>
              Try again
            </Button>
            <Link href="/" className={buttonVariants({ variant: "ghost" })}>
              Home
            </Link>
          </div>
        }
      />
    </div>
  );
}
