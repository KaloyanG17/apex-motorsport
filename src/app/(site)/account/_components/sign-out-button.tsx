"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "./api";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setPending(true);
    setError(null);
    const res = await apiFetch<unknown>("/api/auth/logout", { method: "POST" });
    if (!res.ok) {
      setPending(false);
      setError(res.error.message);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <span className="flex items-center gap-3">
      {error && (
        <span role="alert" className="text-xs text-warn">
          {error}
        </span>
      )}
      <Button type="button" variant="secondary" size="sm" onClick={onClick} disabled={pending}>
        {pending ? "Signing out…" : "Sign out"}
      </Button>
    </span>
  );
}
