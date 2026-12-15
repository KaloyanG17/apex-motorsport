import { describe, expect, it } from "vitest";
import { BCRYPT_COST, getDummyHash, hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("uses bcrypt cost 12 by default and never stores plaintext", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(BCRYPT_COST).toBe(12);
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(hash).not.toContain("correct horse");
  });

  it("verifies the right password and rejects the wrong one", async () => {
    const hash = await hashPassword("s3cret-pass", 4);
    await expect(verifyPassword("s3cret-pass", hash)).resolves.toBe(true);
    await expect(verifyPassword("s3cret-Pass", hash)).resolves.toBe(false);
  });

  it("salts: same password gives different hashes", async () => {
    const [a, b] = await Promise.all([hashPassword("same", 4), hashPassword("same", 4)]);
    expect(a).not.toBe(b);
  });

  it("returns false (not throws) for malformed hashes", async () => {
    await expect(verifyPassword("x", "not-a-hash")).resolves.toBe(false);
  });

  it("dummy hash is a valid bcrypt hash that matches nothing realistic", async () => {
    const dummy = await getDummyHash();
    expect(dummy).toMatch(/^\$2[aby]\$12\$/);
    await expect(verifyPassword("password", dummy)).resolves.toBe(false);
  });
});
