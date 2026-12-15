import "server-only";
import bcrypt from "bcryptjs";

/** bcrypt cost factor. 12 ≈ 200–300 ms on commodity hardware. */
export const BCRYPT_COST = 12;

/** bcrypt only uses the first 72 bytes of input; longer passwords are rejected at validation time. */
export const MAX_PASSWORD_BYTES = 72;

export function hashPassword(plain: string, cost: number = BCRYPT_COST): Promise<string> {
  return bcrypt.hash(plain, cost);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}

/**
 * A valid bcrypt hash of a random string, used to spend the same time on unknown-email logins
 * as on real ones (prevents user enumeration via response timing). Computed lazily once.
 */
let dummyHash: Promise<string> | null = null;
export function getDummyHash(): Promise<string> {
  dummyHash ??= bcrypt.hash(`dummy-${Math.random()}-${Date.now()}`, BCRYPT_COST);
  return dummyHash;
}
