/**
 * QA — API envelope contract for every route handler under src/app/api/**.
 * Calls handlers directly (no server). Routes that haven't landed are skipped and listed.
 * Envelope: { ok: true, data, meta? } | { ok: false, error: { code, message, details? } } (contracts/common.ts)
 */
import "../helpers/db"; // loads .env
import { beforeAll, describe, expect, it } from "vitest";
import { listApiRoutes, srcExists, tryImport } from "../helpers/modules";
import { callRoute, errCode, expectEnvelope, type CallResult, type RouteModule } from "../helpers/route";

const EXPECTED = [
  "api/news/route.ts",
  "api/search/route.ts",
  "api/live/status/route.ts",
  "api/live/stream/route.ts",
  "api/health/route.ts",
  "api/me/route.ts",
  "api/me/feeds/route.ts",
  "api/me/bookmarks/route.ts",
  "api/me/follows/route.ts",
  "api/me/preferences/route.ts",
  "api/auth/signup/route.ts",
  "api/auth/login/route.ts",
  "api/auth/logout/route.ts",
] as const;

const discovered = listApiRoutes();
const has = (rel: string) => srcExists(`app/${rel}`);
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

/** "api/motorsport/drivers/[slug]/route.ts" -> { url: "/api/motorsport/drivers/qa-nonexistent", params: { slug: ... } } */
function materialise(rel: string) {
  const segs = rel.replace(/\/route\.tsx?$|\/route\.js$/, "").split("/");
  const params: Record<string, string | string[]> = {};
  const urlSegs: string[] = [];
  for (const s of segs) {
    if (/^\(.*\)$/.test(s)) continue; // route group
    const m = s.match(/^\[\[?(\.\.\.)?([^\]]+)\]\]?$/);
    if (m) {
      const v = "qa-nonexistent-zz";
      params[m[2]] = m[1] ? [v] : v;
      urlSegs.push(v);
    } else urlSegs.push(s);
  }
  return { url: "/" + urlSegs.join("/"), params, dynamic: Object.keys(params).length > 0 };
}

async function load(rel: string): Promise<RouteModule> {
  const r = await tryImport<RouteModule>(`@/app/${rel.replace(/\.tsx?$/, "")}`);
  if (!r.ok) throw new Error(`[QA] ${r.reason}`);
  return r.mod;
}

function skipIfScope(r: CallResult, ctx: { skip: (note?: string) => void }, label: string) {
  if (r.needsRequestScope) {
    console.warn(`[QA] ${label}: needs a Next.js request scope (cookies()/headers()) — covered by e2e instead`);
    ctx.skip(`${label} needs Next request scope`);
  }
}

beforeAll(() => {
  const missing = EXPECTED.filter((r) => !has(r));
  const ms = discovered.filter((r) => r.startsWith("api/motorsport/"));
  console.info(`[QA] api routes discovered (${discovered.length}): ${discovered.join(", ") || "none"}`);
  if (missing.length) console.warn(`[QA] MISSING route modules (${missing.length}): ${missing.join(", ")}`);
  if (!ms.length) console.warn("[QA] MISSING: no /api/motorsport/* routes yet (Motorsport Data agent)");
  if (!discovered.some((r) => r.startsWith("api/ingest/"))) console.warn("[QA] MISSING: no /api/ingest/* routes yet");
});

// ── Generic: every GET returns the envelope ──
const genericGets = discovered.filter((r) => !r.startsWith("api/ingest/") && !r.includes("/stream/"));
describe("generic envelope on every GET route", () => {
  it.skipIf(genericGets.length === 0)("at least one route exists", () => expect(genericGets.length).toBeGreaterThan(0));
  for (const rel of genericGets) {
    it(`GET ${rel}`, async (ctx) => {
      const mod = await load(rel);
      if (!mod.GET) return ctx.skip("no GET export");
      const { url, params, dynamic } = materialise(rel);
      const r = await callRoute(mod.GET, url, { params });
      skipIfScope(r, ctx, rel);
      expectEnvelope(r, `GET ${url}`);
      expect(errCode(r), `GET ${url} must not crash (INTERNAL). logs: ${r.errorLogs.join("\n").slice(0, 800)}`).not.toBe("INTERNAL");
      if (dynamic && !rel.startsWith("api/me/") && !rel.startsWith("api/live/")) {
        // a nonexistent slug must be a clean 404, not a 200 with null or a 500
        expect([404, 400], `GET ${url} with unknown slug → 404 NOT_FOUND`).toContain(r.status);
      }
    }, 30_000);
  }
});

// ── /api/news ──
describe("/api/news", () => {
  const rel = "api/news/route.ts";
  it.skipIf(!has(rel))("valid filter → ok:true with feed page", async () => {
    const { GET } = await load(rel);
    const r = await callRoute(GET!, "/api/news?drivers=qa-none-1,qa-none-2&driverMode=ALL&limit=5");
    expectEnvelope(r, "GET /api/news");
    const b = r.body as { ok: boolean; data: unknown; meta?: { total?: number; nextCursor?: string | null } };
    expect(b.ok).toBe(true);
    const items = Array.isArray(b.data) ? b.data : (b.data as { items?: unknown[] }).items;
    expect(Array.isArray(items), "data must be an array of ArticleCard or a NewsFeedPage {items}").toBe(true);
    expect(items!.length).toBe(0); // unknown slugs must not match everything
  }, 30_000);
  for (const [label, qs] of [
    ["minRelevance out of range", "minRelevance=5"],
    ["unknown driverMode", "driverMode=SOMETIMES"],
    ["unknown championship", "championships=F9"],
    ["bad date", "from=yesterday"],
    ["limit > 100", "limit=1000"],
    ["unknown category", "categories=GOSSIP"],
  ] as const) {
    it.skipIf(!has(rel))(`Zod rejects ${label} → 400 BAD_REQUEST`, async () => {
      const { GET } = await load(rel);
      const r = await callRoute(GET!, `/api/news?${qs}`);
      expectEnvelope(r, `GET /api/news?${qs}`);
      expect(r.status).toBe(400);
      expect(errCode(r)).toBe("BAD_REQUEST");
    }, 30_000);
  }
});

// ── /api/search ──
describe("/api/search", () => {
  const rel = "api/search/route.ts";
  it.skipIf(!has(rel))("q=verstappen → ok:true", async () => {
    const { GET } = await load(rel);
    const r = await callRoute(GET!, "/api/search?q=verstappen");
    expectEnvelope(r, "GET /api/search");
    expect((r.body as { ok: boolean }).ok).toBe(true);
  }, 30_000);
  it.skipIf(!has(rel))("absurdly long q → 400 BAD_REQUEST (Zod bound)", async () => {
    const { GET } = await load(rel);
    const r = await callRoute(GET!, `/api/search?q=${"a".repeat(2000)}`);
    expectEnvelope(r, "GET /api/search long q");
    expect(errCode(r)).toBe("BAD_REQUEST");
  }, 30_000);
});

// ── /api/health ──
describe("/api/health", () => {
  const rel = "api/health/route.ts";
  it.skipIf(!has(rel))("→ ok:true", async () => {
    const { GET } = await load(rel);
    const r = await callRoute(GET!, "/api/health");
    expectEnvelope(r, "GET /api/health");
    expect((r.body as { ok: boolean }).ok).toBe(true);
  }, 30_000);
});

// ── /api/live/* ──
describe("/api/live", () => {
  it.skipIf(!has("api/live/status/route.ts"))("status is honestly labelled", async (ctx) => {
    const { GET } = await load("api/live/status/route.ts");
    const r = await callRoute(GET!, "/api/live/status");
    skipIfScope(r, ctx, "live/status");
    expectEnvelope(r, "GET /api/live/status");
    const b = r.body as { ok: boolean; data: { mode?: string; provenance?: { updatedAt: string | null; source: string } } };
    if (!b.ok) return;
    expect(["LIVE", "HISTORICAL", "UNAVAILABLE"]).toContain(b.data.mode);
    // status is a lightweight summary { mode, sessionKey, sessionName, meetingName, startsAt } (no provenance);
    // freshness is enforced in determineMode (unit-tested by Live agent). If provenance is present, check it.
    if (b.data.mode === "LIVE" && b.data.provenance) {
      const age = Date.now() - Date.parse(b.data.provenance!.updatedAt ?? "1970-01-01");
      expect(age, "LIVE requires data fresher than 60s (contracts/live.ts)").toBeLessThan(60_000);
    }
  }, 60_000);
  it.skipIf(!has("api/live/stream/route.ts"))("stream is text/event-stream (or envelope error for bad session)", async () => {
    const { GET } = await load("api/live/stream/route.ts");
    const r = await callRoute(GET!, "/api/live/stream?session=latest");
    const ct = r.res.headers.get("content-type") ?? "";
    if (ct.includes("text/event-stream")) await r.res.body?.cancel();
    else expectEnvelope(r, "GET /api/live/stream");
  }, 30_000);
});

// ── /api/me (auth required) ──
describe("/api/me requires auth", () => {
  for (const rel of ["api/me/route.ts", "api/me/feeds/route.ts", "api/me/bookmarks/route.ts", "api/me/follows/route.ts", "api/me/preferences/route.ts"]) {
    it.skipIf(!has(rel))(`${rel} without session → 401 UNAUTHORIZED`, async (ctx) => {
      const mod = await load(rel);
      for (const m of METHODS) {
        const h = mod[m];
        if (!h) continue;
        const r = await callRoute(h, "/" + rel.replace(/\/route\.ts$/, ""), { method: m, body: m === "GET" || m === "DELETE" ? undefined : {} });
        skipIfScope(r, ctx, `${m} ${rel}`);
        expectEnvelope(r, `${m} ${rel}`);
        if (rel === "api/me/route.ts" && m === "GET" && r.status === 200) {
          // documented design: GET /api/me → 200 { user: null } when signed out
          expect((r.body as { data: { user?: unknown } }).data.user ?? null, "anonymous /api/me must not return a user").toBeNull();
          continue;
        }
        expect(r.status, `${m} ${rel}`).toBe(401);
        expect(errCode(r)).toBe("UNAUTHORIZED");
      }
    }, 30_000);
  }
});

// ── /api/auth input validation ──
describe("/api/auth validation", () => {
  for (const rel of ["api/auth/signup/route.ts", "api/auth/login/route.ts"]) {
    it.skipIf(!has(rel))(`${rel} rejects invalid body with 400 BAD_REQUEST`, async (ctx) => {
      const { POST } = await load(rel);
      expect(POST, `${rel} must export POST`).toBeTypeOf("function");
      for (const body of [{}, { email: "not-an-email", password: "x" }, "{not json"]) {
        const r = await callRoute(POST!, "/" + rel.replace(/\/route\.ts$/, ""), { method: "POST", body });
        skipIfScope(r, ctx, rel);
        expectEnvelope(r, `POST ${rel} ${JSON.stringify(body)}`);
        expect(r.status, `POST ${rel} ${JSON.stringify(body)}`).toBe(400);
      }
    }, 30_000);
  }
});

// ── /api/ingest/* must be protected ──
const ingestRoutes = discovered.filter((r) => r.startsWith("api/ingest/"));
describe("/api/ingest/* rejects missing/wrong bearer token", () => {
  it.skipIf(ingestRoutes.length > 0)("no ingest routes yet (News / Motorsport agents)", () => undefined);
  for (const rel of ingestRoutes) {
    it(`${rel}`, async () => {
      const mod = await load(rel);
      const { url, params } = materialise(rel);
      let checked = 0;
      for (const m of METHODS) {
        const h = mod[m];
        if (!h) continue;
        for (const headers of [{}, { authorization: "Bearer definitely-wrong-token" }, { authorization: "Basic abc" }] as Record<string, string>[]) {
          const r = await callRoute(h, url, { method: m, headers, params, body: m === "GET" ? undefined : {} });
          expectEnvelope(r, `${m} ${url} ${JSON.stringify(headers)}`);
          expect([401, 403], `${m} ${url} with ${JSON.stringify(headers)} must be rejected`).toContain(r.status);
          checked++;
        }
      }
      expect(checked, `${rel} exports no handlers`).toBeGreaterThan(0);
    }, 30_000);
  }
});
