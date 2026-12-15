import "server-only";
import { ApiError } from "@/server/api";

/**
 * Requires `Content-Type: application/json`. Cross-site HTML forms can only send urlencoded/multipart/text-plain
 * without a CORS preflight, so this (plus SameSite=Lax cookies) blocks CSRF incl. login-CSRF.
 */
function assertJson(req: Request) {
  const ct = req.headers.get("content-type") ?? "";
  if (!/^application\/(.+\+)?json\b/i.test(ct.trim())) {
    throw new ApiError("BAD_REQUEST", "Content-Type must be application/json");
  }
}

/** Parses a JSON request body; malformed/empty JSON or non-JSON content type → 400 instead of 500. */
export async function readJson(req: Request): Promise<unknown> {
  assertJson(req);
  try {
    return await req.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

/** Like readJson but returns {} when the body is empty (for DELETE that also accepts query params). */
export async function readOptionalJson(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (!text.trim()) return {};
  assertJson(req);
  try {
    const v: unknown = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

/** Personal data must never be cached by browsers/CDNs. */
export const NO_STORE: ResponseInit = { headers: { "Cache-Control": "private, no-store" } };
