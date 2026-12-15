import { ok, handle } from "@/server/api";
import { getCurrentUser } from "@/server/auth";
import { NO_STORE } from "@/server/users";

/** GET /api/me — the signed-in user, or null (200 either way). */
export const GET = handle(async () => {
  const user = await getCurrentUser();
  return ok({ user }, undefined, NO_STORE);
});
