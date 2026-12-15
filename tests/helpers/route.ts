/**
 * Invoke Next.js App Router route handlers directly (no server). Captures console.error so we can
 * distinguish real failures from "needs a Next request scope" limitations (cookies()/headers()).
 */
// next-scope must load before any next/* module (installs globalThis.AsyncLocalStorage)
import { runInRequestScope } from "./next-scope";
import { NextRequest } from "next/server";
import { expect } from "vitest";
import { API_ERROR_CODES } from "@/contracts/common";

export type Handler = (req: NextRequest, ctx: { params: Promise<Record<string, string | string[]>> }) => Promise<Response>;
export type RouteModule = Partial<Record<"GET" | "POST" | "PUT" | "PATCH" | "DELETE", Handler>>;

export interface CallResult {
  res: Response;
  status: number;
  body: unknown;
  rawText: string;
  errorLogs: string[];
  /** true if the handler failed because it needs a Next.js request scope (cookies()/headers()/after()). */
  needsRequestScope: boolean;
}

const REQUEST_SCOPE_RE = /outside a request scope|was called outside|requestAsyncStorage|workUnitAsyncStorage|Invariant: (cookies|headers)/i;

export const BASE = "http://localhost:3100";

export async function callRoute(
  handler: Handler,
  urlPath: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string>; params?: Record<string, string | string[]> } = {},
): Promise<CallResult> {
  const headers = new Headers(init.headers);
  let body: string | undefined;
  if (init.body !== undefined) {
    body = typeof init.body === "string" ? init.body : JSON.stringify(init.body);
    if (!headers.has("content-type")) headers.set("content-type", "application/json");
  }
  const req = new NextRequest(new URL(urlPath, BASE), { method: init.method ?? "GET", headers, body });
  const errorLogs: string[] = [];
  const origErr = console.error;
  console.error = (...a: unknown[]) => {
    errorLogs.push(a.map(String).join(" "));
  };
  let res: Response;
  let thrown: unknown;
  try {
    res = await runInRequestScope(req, urlPath.split("?")[0], () => handler(req, { params: Promise.resolve(init.params ?? {}) }));
  } catch (e) {
    thrown = e;
    res = new Response(JSON.stringify({ __thrown: String(e) }), { status: 599 });
  } finally {
    console.error = origErr;
  }
  if (thrown) errorLogs.push(thrown instanceof Error ? `${thrown.message}\n${thrown.stack}` : String(thrown));
  const ct = res.headers.get("content-type") ?? "";
  let rawText = "";
  let parsed: unknown = null;
  if (!ct.includes("text/event-stream")) {
    rawText = await res.text();
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }
  return {
    res,
    status: res.status,
    body: parsed,
    rawText,
    errorLogs,
    needsRequestScope: errorLogs.some((l) => REQUEST_SCOPE_RE.test(l)),
  };
}

/** Assert the standard API envelope (ARCHITECTURE §5, contracts/common.ts). */
export function expectEnvelope(r: CallResult, label: string) {
  expect(r.body, `${label}: body must be JSON (status ${r.status}, got: ${r.rawText.slice(0, 200)})`).toBeTypeOf("object");
  const b = r.body as Record<string, unknown>;
  expect(typeof b.ok, `${label}: envelope must have boolean "ok"`).toBe("boolean");
  if (b.ok === true) {
    expect(r.status, `${label}: ok:true must be 2xx`).toBeLessThan(300);
    expect("data" in b, `${label}: ok:true must carry "data"`).toBe(true);
  } else {
    expect(r.status, `${label}: ok:false must be >= 400`).toBeGreaterThanOrEqual(400);
    const err = b.error as Record<string, unknown> | undefined;
    expect(err, `${label}: ok:false must carry "error"`).toBeTypeOf("object");
    expect(API_ERROR_CODES as readonly string[], `${label}: error.code must be a known ApiErrorCode`).toContain(err!.code);
    expect(typeof err!.message, `${label}: error.message must be a string`).toBe("string");
  }
}

export function errCode(r: CallResult): string | undefined {
  const b = r.body as { ok?: boolean; error?: { code?: string } } | null;
  return b && b.ok === false ? b.error?.code : undefined;
}

/** Extract `name=value` pairs from Set-Cookie headers into a Cookie request header value. */
export function cookieHeaderFrom(res: Response, prev = ""): string {
  const jar = new Map<string, string>();
  for (const part of prev.split(/;\s*/).filter(Boolean)) {
    const i = part.indexOf("=");
    jar.set(part.slice(0, i), part.slice(i + 1));
  }
  const setCookies = typeof (res.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie === "function"
    ? (res.headers as Headers & { getSetCookie: () => string[] }).getSetCookie()
    : (res.headers.get("set-cookie") ?? "").split(/,(?=[^;]+=)/);
  for (const sc of setCookies) {
    const [pair] = sc.split(";");
    const i = pair.indexOf("=");
    if (i <= 0) continue;
    const name = pair.slice(0, i).trim();
    const value = pair.slice(i + 1).trim();
    if (value === "" || /max-age=0|expires=Thu, 01 Jan 1970/i.test(sc)) jar.delete(name);
    else jar.set(name, value);
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}
