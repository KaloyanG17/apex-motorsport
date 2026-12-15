import "server-only";
import { ProviderError } from "@/contracts/providers";
import { logger } from "./logger";

export interface FetchJsonOptions {
  provider: string;
  timeoutMs?: number;
  retries?: number;
  /** minimum ms between requests to the same provider (simple client-side rate limit) */
  minIntervalMs?: number;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

const lastCall = new Map<string, number>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function throttle(provider: string, minIntervalMs: number) {
  const prev = lastCall.get(provider) ?? 0;
  const wait = prev + minIntervalMs - Date.now();
  lastCall.set(provider, Math.max(Date.now(), prev + minIntervalMs));
  if (wait > 0) await sleep(wait);
}

/**
 * Resilient fetch for ALL outbound provider calls: timeout, exponential backoff with jitter,
 * honours Retry-After on 429/503, per-provider throttling. Throws ProviderError.
 */
export async function fetchWithRetry(url: string, opts: FetchJsonOptions): Promise<Response> {
  const { provider, timeoutMs = 10_000, retries = 3, minIntervalMs = 250, headers, signal } = opts;
  let attempt = 0;
  for (;;) {
    await throttle(provider, minIntervalMs);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    signal?.addEventListener("abort", () => ctrl.abort(), { once: true });
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "ApexMotorsport/0.1 (+aggregator)", Accept: "*/*", ...headers },
        signal: ctrl.signal,
        cache: "no-store",
      });
      if (res.ok) return res;
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= retries) {
        throw new ProviderError(provider, `HTTP ${res.status} for ${url}`, res.status, retryable);
      }
      const ra = Number(res.headers.get("retry-after"));
      const backoff = Number.isFinite(ra) && ra > 0 ? ra * 1000 : 2 ** attempt * 500 + Math.random() * 250;
      logger.warn("provider retry", { provider, status: res.status, attempt, backoff });
      await sleep(backoff);
    } catch (e) {
      if (e instanceof ProviderError) throw e;
      if (signal?.aborted) throw new ProviderError(provider, "aborted", undefined, false);
      if (attempt >= retries) throw new ProviderError(provider, `network error: ${String(e)}`);
      await sleep(2 ** attempt * 500 + Math.random() * 250);
    } finally {
      clearTimeout(timer);
    }
    attempt++;
  }
}

export async function fetchJson<T>(url: string, opts: FetchJsonOptions): Promise<T> {
  const res = await fetchWithRetry(url, opts);
  return (await res.json()) as T;
}
