"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "./api";

/** Issues a DELETE to `url`, then refreshes the server-rendered account data. Shows inline errors. */
export function RemoveButton({ url, label, pendingLabel = "Removing…", srLabel }: { url: string; label: string; pendingLabel?: string; srLabel: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setPending(true);
    setError(null);
    const res = await apiFetch<unknown>(url, { method: "DELETE" });
    if (!res.ok) {
      setPending(false);
      setError(res.error.message);
      return;
    }
    router.refresh();
  }

  return (
    <span className="flex shrink-0 items-center gap-2">
      {error && (
        <span role="alert" className="text-xs text-warn">
          {error}
        </span>
      )}
      <Button type="button" variant="ghost" size="sm" onClick={onClick} disabled={pending} aria-label={srLabel}>
        {pending ? pendingLabel : label}
      </Button>
    </span>
  );
}
