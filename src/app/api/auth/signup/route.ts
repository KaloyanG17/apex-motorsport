import { ok, handle } from "@/server/api";
import { SignupSchema, signupUser } from "@/server/auth";
import { NO_STORE, readJson } from "@/server/users";

/** POST /api/auth/signup — creates the account and signs in (sets the session cookie). */
export const POST = handle(async (req: Request) => {
  const input = SignupSchema.parse(await readJson(req));
  const user = await signupUser(input);
  return ok({ user }, undefined, { status: 201, ...NO_STORE });
});
