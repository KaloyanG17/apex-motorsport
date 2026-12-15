/**
 * Run an App Router route handler inside a Next.js request scope under Vitest, so `cookies()`,
 * `headers()` and `connection()` work like they do in `next dev`. Uses Next internals
 * (next/dist/server/...) — pinned to next@16.5.x; if Next changes these, `available` turns false
 * and the tests fall back to skipping (flow still covered by e2e).
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createRequire } from "node:module";
import path from "node:path";
import { ROOT } from "./modules";

interface Als<S> { run<R>(store: S, fn: () => R): R }
interface Internals {
  workAsyncStorage: Als<unknown>;
  workUnitAsyncStorage: Als<unknown>;
  createRequestStoreForAPI: (
    req: { headers: Record<string, string> },
    url: { pathname: string; search?: string },
    implicitTags: unknown,
    onUpdateCookies: ((cookies: string[]) => void) | undefined,
    previewProps: undefined,
    hmrRefreshHash: undefined,
  ) => unknown;
  createWorkStore: (ctx: Record<string, unknown>) => unknown;
}

// Next's server bootstrap installs this global; without it Next uses a fake ALS that throws on run().
// Must happen before any next/* server module is first required (import this file first).
const g = globalThis as unknown as { AsyncLocalStorage?: typeof AsyncLocalStorage };
g.AsyncLocalStorage ??= AsyncLocalStorage;

let internals: Internals | null = null;
let loadError: string | null = null;
try {
  const req = createRequire(path.join(ROOT, "package.json"));
  internals = {
    workAsyncStorage: req("next/dist/server/app-render/work-async-storage.external").workAsyncStorage,
    workUnitAsyncStorage: req("next/dist/server/app-render/work-unit-async-storage.external").workUnitAsyncStorage,
    createRequestStoreForAPI: req("next/dist/server/async-storage/request-store").createRequestStoreForAPI,
    createWorkStore: req("next/dist/server/async-storage/work-store").createWorkStore,
  };
} catch (e) {
  loadError = String(e);
}

export const scopeAvailable = () => internals !== null;
export const scopeLoadError = () => loadError;

/** Calls `fn` inside work + request stores; Set-Cookie written via cookies().set() is appended to the Response. */
export async function runInRequestScope(request: Request, route: string, fn: () => Promise<Response>): Promise<Response> {
  if (!internals) return fn();
  const url = new URL(request.url);
  const headers: Record<string, string> = {};
  request.headers.forEach((v, k) => (headers[k] = v));
  let setCookies: string[] = [];
  const requestStore = internals.createRequestStoreForAPI(
    { headers },
    { pathname: url.pathname, search: url.search },
    { tags: [], expirationsByCacheKind: new Map() },
    (c) => {
      setCookies = c;
    },
    undefined,
    undefined,
  );
  const workStore = internals.createWorkStore({
    page: route,
    renderOpts: {
      experimental: {},
      cacheLifeProfiles: {},
      waitUntil: undefined,
      onClose: () => undefined,
      onAfterTaskError: undefined,
      cacheComponents: false,
    },
    isPrefetchRequest: false,
    buildId: "qa-vitest",
    previouslyRevalidatedTags: [],
  });
  const res = await internals.workAsyncStorage.run(workStore, () =>
    internals!.workUnitAsyncStorage.run(requestStore, fn),
  );
  if (!setCookies.length) return res;
  const h = new Headers(res.headers);
  for (const c of setCookies) h.append("set-cookie", c);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
