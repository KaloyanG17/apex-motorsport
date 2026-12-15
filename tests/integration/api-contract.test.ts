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
// Live session/sessions/drivers/telemetry/stream call OpenF1 over the network by default (slow, rate-limited):
// they get deterministic validation tests below instead. /api/live/status stays (cached, lightweight).
const NETWORK_LIVE = /^api\/live\/(session|sessions|drivers|telemetry|stream)\//;
const genericGets = discovered.filter((r) => !r.startsWith("api/ingest/") && !NETWORK_LIVE.test(r));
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
  // Invalid query values: §5 says Zod → 400. The shared URL parser (src/lib/url-state/news-filter.ts) instead
  // DROPS invalid values before Zod (lenient, documented). Accept either, but never let an invalid value through.
  for (const [label, qs, check] of [
    ["minRelevance out of range", "minRelevance=5", (f: Record<string, unknown>) => expect(f.minRelevance).toBeLessThanOrEqual(1)],
    ["unknown driverMode", "driverMode=SOMETIMES", (f: Record<string, unknown>) => expect(["ANY", "ALL"]).toContain(f.driverMode)],
    ["unknown championship", "c=F9", (f: Record<string, unknown>) => expect(f.championships).toEqual([])],
    ["bad date", "from=yesterday", (f: Record<string, unknown>) => expect(f.from).toBeUndefined()],
    ["unknown category", "categories=GOSSIP", (f: Record<string, unknown>) => expect(f.categories).toEqual([])],
  ] as const) {
    it.skipIf(!has(rel))(`invalid ${label} → 400, or dropped (never applied)`, async () => {
      const { GET } = await load(rel);
      const r = await callRoute(GET!, `/api/news?${qs}&limit=1`);
      expectEnvelope(r, `GET /api/news?${qs}`);
      if (r.status === 400) return expect(errCode(r)).toBe("BAD_REQUEST");
      expect(r.status).toBe(200);
      check((r.body as { data: { appliedFilter: Record<string, unknown> } }).data.appliedFilter);
    }, 30_000);
  }
  it.skipIf(!has(rel))("limit > 100 → 400 BAD_REQUEST", async () => {
    const { GET } = await load(rel);
    const r = await callRoute(GET!, "/api/news?limit=1000");
    expectEnvelope(r, "GET /api/news?limit=1000");
    expect(errCode(r)).toBe("BAD_REQUEST");
  }, 30_000);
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
  for (const [rel, qs] of [
    ["api/live/session/route.ts", "key=../etc"],
    ["api/live/drivers/route.ts", "session=abc"],
    ["api/live/drivers/route.ts", ""],
    ["api/live/sessions/route.ts", "limit=1000"],
    ["api/live/telemetry/route.ts", "session=9158&driver=0"],
    ["api/live/telemetry/route.ts", "driver=1"],
    ["api/live/stream/route.ts", "session=;drop"],
  ] as const) {
    it.skipIf(!has(rel))(`${rel}?${qs} → 400 BAD_REQUEST envelope (no provider call)`, async () => {
      const { GET } = await load(rel);
      const url = "/" + rel.replace(/\/route\.ts$/, "") + (qs ? `?${qs}` : "");
      const r = await callRoute(GET!, url);
      expectEnvelope(r, `GET ${url}`);
      expect(r.status).toBe(400);
      expect(errCode(r)).toBe("BAD_REQUEST");
    }, 15_000);
  }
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

// ── /api/motorsport/* ──
describe("/api/motorsport", () => {
  for (const [rel, qs] of [
    ["api/motorsport/drivers/route.ts", "championship=F9"],
    ["api/motorsport/teams/route.ts", "season=abc"],
    ["api/motorsport/meetings/route.ts", "limit=500"],
    ["api/motorsport/standings/route.ts", "kind=PODIUM"],
    ["api/motorsport/search/route.ts", "q=x"],
  ] as const) {
    it.skipIf(!has(rel))(`${rel}?${qs} → 400 BAD_REQUEST`, async () => {
      const { GET } = await load(rel);
      const r = await callRoute(GET!, "/" + rel.replace(/\/route\.ts$/, "") + `?${qs}`);
      expectEnvelope(r, `${rel}?${qs}`);
      expect(r.status).toBe(400);
      expect(errCode(r)).toBe("BAD_REQUEST");
    }, 15_000);
  }

  it.skipIf(!has("api/motorsport/standings/route.ts"))("F2/F3 standings are never fabricated (no licensed feed)", async () => {
    const { GET } = await load("api/motorsport/standings/route.ts");
    for (const c of ["F2", "F3"]) {
      const r = await callRoute(GET!, `/api/motorsport/standings?championship=${c}`);
      expectEnvelope(r, `standings ${c}`);
      const b = r.body as { ok: boolean; data: { rows?: unknown[] } | null };
      if (b.ok) expect(b.data?.rows ?? [], `${c} standings rows must be empty/null`).toEqual([]);
    }
  }, 15_000);

  it.skipIf(!has("api/motorsport/drivers/route.ts"))("F2/F3 drivers from fixtures carry provenance.isFixture", async () => {
    const { GET } = await load("api/motorsport/drivers/route.ts");
    const r = await callRoute(GET!, "/api/motorsport/drivers?championship=F2");
    expectEnvelope(r, "drivers F2");
    const list = ((r.body as { data: unknown }).data ?? []) as { provenance?: { isFixture: boolean; source: string } }[];
    for (const d of Array.isArray(list) ? list : []) {
      if (d.provenance?.source === "fixture") expect(d.provenance.isFixture).toBe(true);
    }
  }, 15_000);
});
