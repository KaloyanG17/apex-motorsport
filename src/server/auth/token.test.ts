import { describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { signSessionToken, verifySessionToken } from "./token";

const SECRET = "test-secret-test-secret-test-secret-1234";
const OTHER = "another-secret-another-secret-another-99";
const inOneDay = () => new Date(Date.now() + 86_400_000);

describe("session token", () => {
  it("round-trips the session id", async () => {
    const token = await signSessionToken("sess_123", inOneDay(), SECRET);
    expect(token.split(".")).toHaveLength(3);
    await expect(verifySessionToken(token, SECRET)).resolves.toBe("sess_123");
  });

  it("rejects a token signed with a different secret", async () => {
    const token = await signSessionToken("sess_123", inOneDay(), OTHER);
    await expect(verifySessionToken(token, SECRET)).resolves.toBeNull();
  });

  it("rejects a tampered payload", async () => {
    const token = await signSessionToken("sess_123", inOneDay(), SECRET);
    const [h, , s] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sid: "sess_admin", iss: "apex-motorsport", aud: "apex-motorsport:session", exp: 9999999999 })).toString("base64url");
    await expect(verifySessionToken(`${h}.${forged}.${s}`, SECRET)).resolves.toBeNull();
  });

  it("rejects an expired token", async () => {
    const token = await signSessionToken("sess_123", new Date(Date.now() - 60_000), SECRET);
    await expect(verifySessionToken(token, SECRET)).resolves.toBeNull();
  });

  it("rejects tokens with wrong audience/issuer or missing sid", async () => {
    const key = new TextEncoder().encode(SECRET);
    const wrongAud = await new SignJWT({ sid: "x" }).setProtectedHeader({ alg: "HS256" }).setIssuer("apex-motorsport").setAudience("other").setExpirationTime("1h").sign(key);
    const noSid = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setIssuer("apex-motorsport").setAudience("apex-motorsport:session").setExpirationTime("1h").sign(key);
    await expect(verifySessionToken(wrongAud, SECRET)).resolves.toBeNull();
    await expect(verifySessionToken(noSid, SECRET)).resolves.toBeNull();
  });

  it("rejects garbage and alg=none tokens", async () => {
    await expect(verifySessionToken("not-a-jwt", SECRET)).resolves.toBeNull();
    const none = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from('{"sid":"x"}').toString("base64url")}.`;
    await expect(verifySessionToken(none, SECRET)).resolves.toBeNull();
  });

  it("refuses short secrets when signing", async () => {
    await expect(signSessionToken("s", inOneDay(), "short")).rejects.toThrow(/32/);
  });
});
