import { ok, handle } from "@/server/api";
import { LoginSchema, loginUser } from "@/server/auth";
import { NO_STORE, readJson } from "@/server/users";

/** POST /api/auth/login — verifies credentials and sets the session cookie. */
export const POST = handle(async (req: Request) => {
  const input = LoginSchema.parse(await readJson(req));
  const user = await loginUser(input);
  return ok({ user }, undefined, NO_STORE);
});
