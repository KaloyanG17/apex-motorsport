/**
 * Tiny client-side fetch helper for our `/api/*` envelope (`{ ok, data }` / `{ ok:false, error }`).
 * Returns a discriminated result instead of throwing on 401/404 so UI can degrade gracefully
 * (e.g. hide a feature whose endpoint has not shipped yet).
 */
import type { ApiResponse } from "@/contracts/common";

export type FetchResult<T> =
  | { kind: "ok"; data: T; status: number }
  | { kind: "missing"; status: 404 | 405 | 501 }
  | { kind: "unauthorized"; status: 401 | 403 }
  | { kind: "error"; status: number; message: string };

export async function fetchApi<T>(input: string, init?: RequestInit & { signal?: AbortSignal }): Promise<FetchResult<T>> {
  let res: Response;
  try {
    res = await fetch(input, { credentials: "same-origin", ...init, headers: { accept: "application/json", ...init?.headers } });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    return { kind: "error", status: 0, message: "Network error" };
  }
  if (res.status === 404 || res.status === 405 || res.status === 501) return { kind: "missing", status: res.status };
  if (res.status === 401 || res.status === 403) return { kind: "unauthorized", status: res.status };
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    // An HTML 404 page or similar — the endpoint does not exist (yet).
    return res.ok ? { kind: "missing", status: 404 } : { kind: "error", status: res.status, message: res.statusText };
  }
  let body: ApiResponse<T> | null = null;
  try {
    body = (await res.json()) as ApiResponse<T>;
  } catch {
    return { kind: "error", status: res.status, message: "Malformed response" };
  }
  if (body && body.ok) return { kind: "ok", data: body.data, status: res.status };
  return { kind: "error", status: res.status, message: body?.error?.message ?? res.statusText };
}
