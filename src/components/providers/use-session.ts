"use client";

/**
 * Session hooks backed by the Backend agent's endpoints:
 *   GET  /api/me            → ApiOk<{ id, email, displayName } | null>   (401 when signed out is also accepted)
 *   POST /api/auth/logout
 *   GET  /api/me/follows    → ApiOk<Follow[]>  (shape parsed defensively, see parseFollows)
 * Every hook degrades to "unavailable" when the endpoint does not exist, so the UI can hide the feature
 * rather than render a dead control.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { ChampionshipCode, EntityRef } from "@/contracts/common";
import { fetchApi } from "./fetch-json";

export interface SessionUser {
  id: string;
  email: string;
  displayName: string | null;
}

export type SessionState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: SessionUser };

export const sessionQueryKey = ["session", "me"] as const;

function toUser(data: unknown): SessionUser | null {
  if (!data || typeof data !== "object") return null;
  const d = ("user" in data ? (data as { user: unknown }).user : data) as Record<string, unknown> | null;
  if (!d || typeof d.id !== "string" || typeof d.email !== "string") return null;
  return { id: d.id, email: d.email, displayName: typeof d.displayName === "string" ? d.displayName : null };
}

export function useSession(): SessionState {
  const q = useQuery({
    queryKey: sessionQueryKey,
    queryFn: async ({ signal }) => {
      const r = await fetchApi<unknown>("/api/me", { signal });
      if (r.kind === "missing") return { status: "unavailable" } as const;
      if (r.kind === "unauthorized") return { status: "anonymous" } as const;
      if (r.kind === "error") throw new Error(r.message);
      const user = toUser(r.data);
      return user ? ({ status: "authenticated", user } as const) : ({ status: "anonymous" } as const);
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });
  if (q.data) return q.data;
  if (q.isError) return { status: "unavailable" };
  return { status: "loading" };
}

export function useSignOut() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async () => {
      const r = await fetchApi<unknown>("/api/auth/logout", { method: "POST" });
      if (r.kind === "error") throw new Error(r.message);
    },
    onSettled: async () => {
      qc.setQueryData(sessionQueryKey, { status: "anonymous" });
      await qc.invalidateQueries({ queryKey: ["me"] });
      router.refresh();
    },
  });
}

export interface FollowedEntity {
  kind: EntityRef["kind"];
  id: string;
  slug: string | null;
  label: string;
  championship?: ChampionshipCode;
  color?: string;
}

const KIND_MAP: Record<string, EntityRef["kind"]> = {
  DRIVER: "driver",
  TEAM: "team",
  MEETING: "meeting",
  CIRCUIT: "circuit",
  CHAMPIONSHIP: "championship",
};

/**
 * Accepts the Backend `FollowDTO[]` (`{ entityKind, entityId, entity: { slug, label, championship } | null }`),
 * plain `EntityRef[]`, or `{ items: [...] }`. Unresolvable rows are skipped.
 */
export function parseFollows(data: unknown): FollowedEntity[] {
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items)
      ? (data as { items: unknown[] }).items
      : [];
  const out: FollowedEntity[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const outer = raw as Record<string, unknown>;
    const inner = outer.entity && typeof outer.entity === "object" ? (outer.entity as Record<string, unknown>) : {};
    const r = { ...outer, ...inner };
    const kindRaw = typeof outer.entityKind === "string" ? outer.entityKind : typeof r.kind === "string" ? r.kind : null;
    const kind = kindRaw ? (KIND_MAP[kindRaw.toUpperCase()] ?? null) : null;
    const id = typeof outer.entityId === "string" ? outer.entityId : typeof r.id === "string" ? r.id : null;
    const label = typeof r.label === "string" ? r.label : typeof r.name === "string" ? r.name : null;
    if (!kind || !id || !label) continue;
    out.push({
      kind,
      id,
      slug: typeof r.slug === "string" ? r.slug : null,
      label,
      championship: r.championship === "F1" || r.championship === "F2" || r.championship === "F3" ? r.championship : undefined,
      color: typeof r.color === "string" ? r.color : undefined,
    });
  }
  return out;
}

export function useFollows(enabled: boolean) {
  return useQuery({
    queryKey: ["me", "follows"],
    enabled,
    queryFn: async ({ signal }) => {
      const r = await fetchApi<unknown>("/api/me/follows", { signal });
      if (r.kind !== "ok") return null;
      return parseFollows(r.data);
    },
    staleTime: 60_000,
  });
}
