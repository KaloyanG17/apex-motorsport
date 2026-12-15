import { describe, expect, it } from "vitest";
import type { Cache } from "@/server/cache";
import { createRateLimiter } from "./rate-limit";

function memoryStore(now: () => number): Cache {
  const m = new Map<string, { v: unknown; exp: number }>();
  return {
    async get<T>(k: string) {
      const hit = m.get(k);
      if (!hit || hit.exp <= now()) return null;
      return hit.v as T;
    },
    async set<T>(k: string, v: T, ttl: number) {
      m.set(k, { v, exp: now() + ttl * 1000 });
    },
    async del(k: string) {
      m.delete(k);
    },
  };
}

describe("rate limiter", () => {
  it("allows up to the limit then blocks within the window", async () => {
    let t = 1_000_000;
    const now = () => t;
    const rl = createRateLimiter({ store: memoryStore(now), limit: 3, windowSeconds: 60, prefix: "t", now });
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rl.hit("ip:a@b.c"));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results[2]!.remaining).toBe(0);
    expect(results[3]!.retryAfter).toBeGreaterThan(0);
    expect(results[3]!.retryAfter).toBeLessThanOrEqual(60);
    t += 10_000;
    expect((await rl.hit("ip:a@b.c")).allowed).toBe(false);
  });

  it("resets after the window elapses", async () => {
    let t = 0;
    const now = () => t;
    const rl = createRateLimiter({ store: memoryStore(now), limit: 1, windowSeconds: 60, prefix: "t", now });
    expect((await rl.hit("k")).allowed).toBe(true);
    expect((await rl.hit("k")).allowed).toBe(false);
    t += 61_000;
    expect((await rl.hit("k")).allowed).toBe(true);
  });

  it("isolates keys and prefixes, and supports manual reset", async () => {
    const now = () => 0;
    const store = memoryStore(now);
    const a = createRateLimiter({ store, limit: 1, windowSeconds: 60, prefix: "a", now });
    const b = createRateLimiter({ store, limit: 1, windowSeconds: 60, prefix: "b", now });
    expect((await a.hit("k")).allowed).toBe(true);
    expect((await a.hit("k")).allowed).toBe(false);
    expect((await a.hit("other")).allowed).toBe(true);
    expect((await b.hit("k")).allowed).toBe(true);
    await a.reset("k");
    expect((await a.hit("k")).allowed).toBe(true);
  });
});
