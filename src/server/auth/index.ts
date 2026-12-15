import "server-only";

/** Public auth API (ARCHITECTURE §4). */
export { getCurrentUser, requireUser, createSession, destroySession, SESSION_COOKIE, SESSION_TTL_SECONDS } from "./session";
export type { CurrentUser } from "./session";
export { signupUser, loginUser } from "./service";
export { SignupSchema, LoginSchema } from "./schemas";
export type { SignupInput, LoginInput } from "./schemas";
