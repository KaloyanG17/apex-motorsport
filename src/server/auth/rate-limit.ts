import "server-only";
import type { Cache } from "@/server/cache";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** seconds until the window resets */
  retryAfter: number;
}

export interface RateLimiter {
  /** Counts one hit against `key` and reports whether it is within the limit. */
  hit(key: string): Promise<RateLimitResult>;
  /** Clears the counter (e.g. after a successful login). */
  reset(key: string): Promise<void>;
}

interface Window {
  count: number;
  resetAt: number;
}

/**
 * Fixed-window rate limiter on top of the shared Cache (Redis in prod, memory in dev).
 * Not strictly atomic under Redis (get+set), which is acceptable for brute-force throttling:
 * concurrent bursts can overshoot by at most the number of in-flight requests.
 */
export function createRateLimiter(opts: {
  store: Cache;
  limit: number;
  windowSeconds: number;
  prefix: string;
  now?: () => number;
}): RateLimiter {
  const now = opts.now ?? Date.now;
  const k = (key: string) => `ratelimit:${opts.prefix}:${key}`;
  return {
    async hit(key) {
      const t = now();
      const existing = await opts.store.get<Window>(k(key));
      const win: Window =
        existing && existing.resetAt > t ? { count: existing.count + 1, resetAt: existing.resetAt } : { count: 1, resetAt: t + opts.windowSeconds * 1000 };
      const ttl = Math.max(1, Math.ceil((win.resetAt - t) / 1000));
      await opts.store.set(k(key), win, ttl);
      return {
        allowed: win.count <= opts.limit,
        remaining: Math.max(0, opts.limit - win.count),
        retryAfter: ttl,
      };
    },
    async reset(key) {
      await opts.store.del(k(key));
    },
  };
}
