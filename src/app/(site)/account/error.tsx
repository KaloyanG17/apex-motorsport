"use client";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/primitives";

export default function AccountError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8">
      <ErrorState
        title="Couldn't load your account"
        description="Something went wrong on our side. Your data is safe — try again in a moment."
        action={
          <Button type="button" variant="secondary" size="sm" onClick={reset}>
            Try again
          </Button>
        }
      />
    </div>
  );
}
