import { ok, handle } from "@/server/api";
import { destroySession } from "@/server/auth";
import { NO_STORE } from "@/server/users";

/** POST /api/auth/logout — deletes the session row and clears the cookie. Idempotent. */
export const POST = handle(async () => {
  await destroySession();
  return ok({ signedOut: true }, undefined, NO_STORE);
});
