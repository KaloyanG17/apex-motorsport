import "server-only";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import type { ApiErr, ApiErrorCode, ApiOk } from "@/contracts/common";
import { ProviderError } from "@/contracts/providers";
import { logger } from "./logger";

const STATUS: Record<ApiErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  UPSTREAM_UNAVAILABLE: 503,
  INTERNAL: 500,
};

export class ApiError extends Error {
  constructor(public code: ApiErrorCode, message: string, public details?: unknown) {
    super(message);
  }
}

export function ok<T>(data: T, meta?: ApiOk<T>["meta"], init?: ResponseInit) {
  return NextResponse.json<ApiOk<T>>({ ok: true, data, ...(meta ? { meta } : {}) }, init);
}

export function fail(code: ApiErrorCode, message: string, details?: unknown) {
  return NextResponse.json<ApiErr>({ ok: false, error: { code, message, details } }, { status: STATUS[code] });
}

/** Wrap a route handler: maps Zod/Api/Provider errors to the standard envelope. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      // Let Next.js control-flow errors (prerender bailout, notFound, redirect) through untouched.
      unstable_rethrow(e);
      if (e instanceof ApiError) return fail(e.code, e.message, e.details);
      if (e instanceof ZodError) return fail("BAD_REQUEST", "Invalid input", e.issues);
      if (e instanceof ProviderError) return fail("UPSTREAM_UNAVAILABLE", e.message);
      logger.error("unhandled api error", { err: e instanceof Error ? e.stack : String(e) });
      return fail("INTERNAL", "Something went wrong");
    }
  };
}
