"use client";

import { Button, ErrorState } from "@/components/ui";

export default function ChampionshipsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="page-container py-16">
      <ErrorState
        title="Couldn't load championships"
        description="The motorsport database didn't respond. This is usually temporary."
        action={<Button onClick={() => retry()}>Try again</Button>}
      />
    </div>
  );
}
