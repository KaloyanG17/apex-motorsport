"use client";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/primitives";

export default function LiveError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-8 md:px-6">
      <ErrorState
        title="Live centre failed to load"
        description="Something went wrong while loading timing data. No data is shown rather than stale or invented timing."
        action={<Button onClick={reset}>Try again</Button>}
      />
    </div>
  );
}
