"use client";

import { Check, Plus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Follow a driver/team via Backend's POST /api/me/follows; signed-out users are sent to /login?next=. */
export function FollowButton({ entityKind, entityId, label }: { entityKind: "DRIVER" | "TEAM"; entityId: string; label: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<"idle" | "busy" | "following" | "error">("idle");

  async function follow() {
    setState("busy");
    try {
      const res = await fetch("/api/me/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityKind, entityId }),
      });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      setState(res.ok || res.status === 409 ? "following" : "error");
    } catch {
      setState("error");
    }
  }

  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={follow}
      disabled={state === "busy" || state === "following"}
      aria-live="polite"
      aria-label={state === "following" ? `Following ${label}` : `Follow ${label}`}
    >
      {state === "following" ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
      {state === "following" ? "Following" : state === "error" ? "Retry follow" : "Follow"}
    </Button>
  );
}
