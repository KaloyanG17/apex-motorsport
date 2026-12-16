import "server-only";
import Redis from "ioredis";
import { env } from "./env";
import { logger } from "./logger";

/**
 * Small JSON cache abstraction. Uses Redis when REDIS_URL is set, otherwise an in-process LRU-ish map.
 * Use for provider responses and expensive aggregate queries. Keys: "<feature>:<thing>:<args>".
 */
export interface Cache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
}

/**
 * TTL bookkeeping uses the monotonic clock (performance.now), not wall time: it is immune to clock jumps and,
 * unlike Date.now(), Next.js allows reading it while prerendering under Cache Components.
 */
const monotonicMs = () => performance.now();

class MemoryCache implements Cache {
  private store = new Map<string, { v: unknown; exp: number }>();
  private readonly max = 2000;
  async get<T>(key: string) {
    const hit = this.store.get(key);
    if (!hit) return null;
    if (hit.exp < monotonicMs()) {
      this.store.delete(key);
      return null;
    }
    return hit.v as T;
  }
  async set<T>(key: string, value: T, ttl: number) {
    if (this.store.size >= this.max) {
      const first = this.store.keys().next().value;
      if (first !== undefined) this.store.delete(first);
    }
    this.store.set(key, { v: value, exp: monotonicMs() + ttl * 1000 });
  }
  async del(key: string) {
    this.store.delete(key);
  }
}

class RedisCache implements Cache {
  constructor(private r: Redis) {}
  async get<T>(key: string) {
    try {
      const raw = await this.r.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch (e) {
      logger.warn("cache.get failed", { key, err: String(e) });
      return null;
    }
  }
  async set<T>(key: string, value: T, ttl: number) {
    try {
      await this.r.set(key, JSON.stringify(value), "EX", ttl);
    } catch (e) {
      logger.warn("cache.set failed", { key, err: String(e) });
    }
  }
  async del(key: string) {
    await this.r.del(key).catch(() => undefined);
  }
}

const g = globalThis as unknown as { __apexCache?: Cache };

export function cache(): Cache {
  if (g.__apexCache) return g.__apexCache;
  const url = env().REDIS_URL;
  g.__apexCache = url ? new RedisCache(new Redis(url, { lazyConnect: false, maxRetriesPerRequest: 2 })) : new MemoryCache();
  return g.__apexCache;
}

/** Read-through helper. */
export async function cached<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const c = cache();
  const hit = await c.get<T>(key);
  if (hit !== null) return hit;
  const value = await load();
  await c.set(key, value, ttlSeconds);
  return value;
}
