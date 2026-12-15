"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui";
import { fetchApi } from "@/components/providers/fetch-json";
import { cn } from "@/lib/utils";

const BOOKMARKS_KEY = ["me", "bookmarks"] as const;

type BookmarkState = { kind: "ok"; ids: Set<string> } | { kind: "anonymous" } | { kind: "missing" };

/**
 * Save-for-later toggle. Signed out ⇒ renders a "Sign in to save" link to /login (no dead button);
 * if the bookmarks endpoint is unavailable it renders nothing.
 */
export function BookmarkButton({ articleId, className }: { articleId: string; className?: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: BOOKMARKS_KEY,
    queryFn: async ({ signal }): Promise<BookmarkState> => {
      const r = await fetchApi<{ articleIds: string[] }>("/api/me/bookmarks", { signal });
      if (r.kind === "unauthorized") return { kind: "anonymous" };
      if (r.kind === "missing") return { kind: "missing" };
      if (r.kind === "error") throw new Error(r.message);
      return { kind: "ok", ids: new Set(r.data.articleIds ?? []) };
    },
    staleTime: 60_000,
  });

  const saved = q.data?.kind === "ok" && q.data.ids.has(articleId);

  const m = useMutation({
    mutationFn: async (save: boolean) => {
      const r = save
        ? await fetchApi("/api/me/bookmarks", { method: "POST", body: JSON.stringify({ articleId }), headers: { "content-type": "application/json" } })
        : await fetchApi(`/api/me/bookmarks?articleId=${encodeURIComponent(articleId)}`, { method: "DELETE" });
      if (r.kind === "unauthorized") throw Object.assign(new Error("signed-out"), { anonymous: true });
      if (r.kind !== "ok") throw new Error(r.kind === "error" ? r.message : "Bookmarks unavailable");
      return save;
    },
    onMutate: (save) => {
      qc.setQueryData<BookmarkState>(BOOKMARKS_KEY, (prev) => {
        if (!prev || prev.kind !== "ok") return prev;
        const ids = new Set(prev.ids);
        if (save) ids.add(articleId);
        else ids.delete(articleId);
        return { kind: "ok", ids };
      });
    },
    onError: (e) => {
      if ((e as { anonymous?: boolean }).anonymous) qc.setQueryData<BookmarkState>(BOOKMARKS_KEY, { kind: "anonymous" });
      void qc.invalidateQueries({ queryKey: BOOKMARKS_KEY });
    },
  });

  if (q.isPending || q.data?.kind === "missing" || q.isError) return null;

  if (q.data?.kind === "anonymous") {
    const next = `/news/${articleId}`;
    return (
      <Link href={`/login?next=${encodeURIComponent(next)}`} className={cn(buttonVariants({ variant: "secondary", size: "md" }), className)}>
        <Bookmark aria-hidden className="size-4" /> Sign in to save
      </Link>
    );
  }

  return (
    <Button
      variant="secondary"
      className={className}
      aria-pressed={saved}
      disabled={m.isPending}
      onClick={() => m.mutate(!saved)}
    >
      {saved ? <BookmarkCheck aria-hidden className="size-4 text-accent" /> : <Bookmark aria-hidden className="size-4" />}
      {saved ? "Saved" : "Save"}
      {m.isError && !(m.error as { anonymous?: boolean }).anonymous && <span className="sr-only"> — couldn’t update, try again</span>}
    </Button>
  );
}
