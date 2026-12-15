import "server-only";
import { SignJWT, jwtVerify } from "jose";

const ISSUER = "apex-motorsport";
const AUDIENCE = "apex-motorsport:session";
const ALG = "HS256";

function key(secret: string): Uint8Array {
  if (secret.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters");
  return new TextEncoder().encode(secret);
}

/** Signs a compact HS256 JWT carrying only the AuthSession id (`sid`). */
export async function signSessionToken(sessionId: string, expiresAt: Date, secret: string): Promise<string> {
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: ALG, typ: "JWT" })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(key(secret));
}

/** Returns the session id if the token is authentic, unexpired and well-formed; otherwise null. Never throws. */
export async function verifySessionToken(token: string, secret: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: [ALG],
    });
    return typeof payload.sid === "string" && payload.sid.length > 0 ? payload.sid : null;
  } catch {
    return null;
  }
}
