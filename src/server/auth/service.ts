import "server-only";
import { db } from "@/server/db";
import { cache } from "@/server/cache";
import { ApiError } from "@/server/api";
import { logger } from "@/server/logger";
import { Prisma } from "@/generated/prisma/client";
import { getDummyHash, hashPassword, verifyPassword } from "./password";
import { createRateLimiter, type RateLimiter } from "./rate-limit";
import type { LoginInput, SignupInput } from "./schemas";
import { createSession, getClientIp, type CurrentUser } from "./session";

let loginLimiter: RateLimiter | null = null;
let signupLimiter: RateLimiter | null = null;
/** 10 login attempts / minute / (IP + email). */
const login = () => (loginLimiter ??= createRateLimiter({ store: cache(), limit: 10, windowSeconds: 60, prefix: "auth:login" }));
/** 5 signups / 10 minutes / IP. */
const signup = () => (signupLimiter ??= createRateLimiter({ store: cache(), limit: 5, windowSeconds: 600, prefix: "auth:signup" }));

const GENERIC_LOGIN_ERROR = "Invalid email or password";
const GENERIC_SIGNUP_ERROR = "Unable to create an account with these details. If you already have an account, sign in instead.";

function rateLimited(retryAfter: number): never {
  throw new ApiError("RATE_LIMITED", "Too many attempts. Please wait and try again.", { retryAfter });
}

export async function signupUser(input: SignupInput): Promise<CurrentUser> {
  const ip = await getClientIp();
  const rl = await signup().hit(ip);
  if (!rl.allowed) rateLimited(rl.retryAfter);

  const passwordHash = await hashPassword(input.password);
  try {
    const user = await db.user.create({
      data: { email: input.email, passwordHash, displayName: input.displayName ?? null, preferences: { create: { championships: [] } } },
      select: { id: true, email: true, displayName: true },
    });
    await createSession(user.id);
    logger.info("auth.signup", { userId: user.id });
    return user;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ApiError("CONFLICT", GENERIC_SIGNUP_ERROR);
    }
    throw e;
  }
}

export async function loginUser(input: LoginInput): Promise<CurrentUser> {
  const ip = await getClientIp();
  const key = `${ip}:${input.email}`;
  const rl = await login().hit(key);
  if (!rl.allowed) rateLimited(rl.retryAfter);

  const user = await db.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, displayName: true, passwordHash: true },
  });
  // Always run one bcrypt compare so response time doesn't reveal whether the email exists.
  const valid = await verifyPassword(input.password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !valid) throw new ApiError("UNAUTHORIZED", GENERIC_LOGIN_ERROR);

  await login().reset(key);
  await createSession(user.id);
  logger.info("auth.login", { userId: user.id });
  return { id: user.id, email: user.email, displayName: user.displayName };
}
