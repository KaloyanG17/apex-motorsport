/** Tiny client-side fetch wrapper for the /api envelope. Safe for "use client" files (no server imports). */
import type { ApiErr, ApiResponse } from "@/contracts/common";

export type FieldErrors = Record<string, string>;

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<ApiResponse<T>> {
  try {
    const res = await fetch(url, {
      ...init,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...init?.headers },
    });
    const body = (await res.json().catch(() => null)) as ApiResponse<T> | null;
    if (body && typeof body === "object" && "ok" in body) return body;
    return { ok: false, error: { code: "INTERNAL", message: `Unexpected response (${res.status})` } };
  } catch {
    return { ok: false, error: { code: "UPSTREAM_UNAVAILABLE", message: "Network error — check your connection and try again." } };
  }
}

/** Maps Zod issue details ({ path, message }[]) from a BAD_REQUEST into per-field messages. */
export function fieldErrors(err: ApiErr["error"]): FieldErrors {
  const out: FieldErrors = {};
  if (err.code !== "BAD_REQUEST" || !Array.isArray(err.details)) return out;
  for (const issue of err.details as { path?: unknown[]; message?: string }[]) {
    const key = issue.path?.[0];
    if (typeof key === "string" && !out[key] && issue.message) out[key] = issue.message;
  }
  return out;
}

/** Only allow same-site relative redirects ("/x"), never protocol-relative ("//evil") or backslash tricks. */
export function safeNext(next: string | null | undefined, fallback = "/account"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
