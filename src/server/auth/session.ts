import "server-only";
import { cache as reactCache } from "react";
import { cookies, headers } from "next/headers";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { ApiError } from "@/server/api";
import { signSessionToken, verifySessionToken } from "./token";

export const SESSION_COOKIE = "apex_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface CurrentUser {
  id: string;
  email: string;
  displayName: string | null;
}

function cookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}

/** Creates an AuthSession row and sets the signed session cookie. Route Handler / Server Function only. */
export async function createSession(userId: string): Promise<void> {
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  // Opportunistic cleanup of this user's expired sessions.
  await db.authSession.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  const session = await db.authSession.create({ data: { userId, expiresAt }, select: { id: true } });
  const token = await signSessionToken(session.id, expiresAt, env().AUTH_SECRET);
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(expiresAt));
}

/** Deletes the current AuthSession row (if any) and clears the cookie. Idempotent. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const sid = await verifySessionToken(token, env().AUTH_SECRET);
    if (sid) await db.authSession.deleteMany({ where: { id: sid } });
  }
  store.set(SESSION_COOKIE, "", { ...cookieOptions(new Date(0)), maxAge: 0 });
}

/**
 * Resolves the signed-in user from the httpOnly session cookie, or null.
 * Deduplicated per request via React cache(). Safe to call from Server Components and Route Handlers.
 */
export const getCurrentUser = reactCache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const sid = await verifySessionToken(token, env().AUTH_SECRET);
  if (!sid) return null;
  const session = await db.authSession.findUnique({
    where: { id: sid },
    select: { expiresAt: true, user: { select: { id: true, email: true, displayName: true } } },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await db.authSession.deleteMany({ where: { id: sid } });
    return null;
  }
  return session.user;
});

/** Like getCurrentUser() but throws ApiError("UNAUTHORIZED") when signed out (mapped to 401 by handle()). */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError("UNAUTHORIZED", "Sign in required");
  return user;
}

/** Best-effort client IP for rate limiting (first hop of x-forwarded-for, then x-real-ip). */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim() || "unknown";
  return h.get("x-real-ip")?.trim() || "unknown";
}
