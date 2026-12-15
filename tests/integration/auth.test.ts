/**
 * QA — auth + user-data flow through route handlers (owner: Backend agent).
 * signup → login → /api/me → saved feed create/list (NewsFilterSchema-validated) → bookmark → logout.
 *
 * Route handlers that use `cookies()` from next/headers need a Next.js request scope and cannot run
 * under Vitest. When detected, the flow is skipped here and covered by tests/e2e/auth.spec.ts (HTTP).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { qaPrefix, testDb } from "../helpers/db";
import { srcExists, tryImport } from "../helpers/modules";
import { callRoute, cookieHeaderFrom, errCode, expectEnvelope, type CallResult, type RouteModule } from "../helpers/route";

const db = testDb();
const P = qaPrefix("auth");
const email = `${P}user@example.test`;
const password = `Qa-${Math.random().toString(36).slice(2)}-${Date.now()}`; // generated per run, never real
const ROUTES = {
  signup: "api/auth/signup/route.ts",
  login: "api/auth/login/route.ts",
  logout: "api/auth/logout/route.ts",
  me: "api/me/route.ts",
  feeds: "api/me/feeds/route.ts",
  bookmarks: "api/me/bookmarks/route.ts",
};
const missing = Object.values(ROUTES).filter((r) => !srcExists(`app/${r}`));
let articleId = "";
let srcId = "";
let scopeBlocked = false;
let cookie = "";

async function route(rel: string): Promise<RouteModule> {
  const r = await tryImport<RouteModule>(`@/app/${rel.replace(/\.ts$/, "")}`);
  if (!r.ok) throw new Error(`[QA] ${r.reason}`);
  return r.mod;
}
function guard(r: CallResult, ctx: { skip: (n?: string) => void }) {
  if (r.needsRequestScope) {
    scopeBlocked = true;
    console.warn("[QA] auth route handlers need a Next.js request scope → flow covered by tests/e2e/auth.spec.ts");
    ctx.skip("needs Next request scope (see e2e/auth.spec.ts)");
  }
}
const dataOf = (r: CallResult) => (r.body as { data?: unknown }).data as Record<string, unknown> | unknown[];

beforeAll(async () => {
  if (missing.length) console.warn(`[QA] auth flow: MISSING routes (Backend agent): ${missing.join(", ")}`);
  const src = await db.newsSource.create({ data: { slug: `${P}src`, name: "QA", homepage: "https://example.test", kind: "MANUAL", enabled: false } });
  srcId = src.id;
  articleId = (
    await db.newsArticle.create({
      data: {
        sourceId: src.id, externalId: `${P}a`, url: "https://example.test/a", canonicalUrl: "https://example.test/a",
        dedupeKey: `${P}a`, title: "QA bookmark target", publishedAt: new Date(), isFixture: true,
      },
    })
  ).id;
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: P } } });
  if (srcId) {
    await db.newsArticle.deleteMany({ where: { sourceId: srcId } });
    await db.newsSource.deleteMany({ where: { id: srcId } });
  }
});

describe.skipIf(missing.length > 0)("auth + user data flow", () => {
  it("signup sets an httpOnly session cookie and never returns the password hash", async (ctx) => {
    const { POST } = await route(ROUTES.signup);
    const r = await callRoute(POST!, "/api/auth/signup", { method: "POST", body: { email, password, displayName: "QA User" } });
    guard(r, ctx);
    expectEnvelope(r, "signup");
    expect([200, 201]).toContain(r.status);
    expect(r.rawText).not.toMatch(/passwordHash|\$2[aby]\$/);
    const sc = r.res.headers.get("set-cookie") ?? "";
    expect(sc, "session cookie set").not.toBe("");
    expect(sc.toLowerCase()).toContain("httponly");
    cookie = cookieHeaderFrom(r.res);
    expect(await db.user.count({ where: { email } })).toBe(1);
  });

  it("duplicate signup → 409 CONFLICT", async (ctx) => {
    if (scopeBlocked) return ctx.skip();
    const { POST } = await route(ROUTES.signup);
    const r = await callRoute(POST!, "/api/auth/signup", { method: "POST", body: { email, password } });
    expectEnvelope(r, "dup signup");
    expect(errCode(r)).toBe("CONFLICT");
  });

  it("wrong password → 401, right password → session cookie", async (ctx) => {
    if (scopeBlocked) return ctx.skip();
    const { POST } = await route(ROUTES.login);
    const bad = await callRoute(POST!, "/api/auth/login", { method: "POST", body: { email, password: password + "x" } });
    expectEnvelope(bad, "bad login");
    expect(bad.status).toBe(401);
    const good = await callRoute(POST!, "/api/auth/login", { method: "POST", body: { email, password } });
    expectEnvelope(good, "login");
    expect(good.status).toBe(200);
    cookie = cookieHeaderFrom(good.res, cookie);
    expect(cookie).not.toBe("");
  });

  it("/api/me returns the current user", async (ctx) => {
    if (scopeBlocked) return ctx.skip();
    const { GET } = await route(ROUTES.me);
    const r = await callRoute(GET!, "/api/me", { headers: { cookie } });
    expectEnvelope(r, "me");
    expect(r.status).toBe(200);
    expect(JSON.stringify(dataOf(r))).toContain(email);
    expect(r.rawText).not.toMatch(/passwordHash/);
  });

  it("saved feed: create (validated by NewsFilterSchema), reject invalid, reject duplicate name, list", async (ctx) => {
    if (scopeBlocked) return ctx.skip();
    const { GET, POST } = await route(ROUTES.feeds);
    const filter = { drivers: ["max-verstappen", "george-russell"], meetings: ["f1-2025-las-vegas"], championships: ["F1"], driverMode: "ANY" };
    const created = await callRoute(POST!, "/api/me/feeds", { method: "POST", headers: { cookie }, body: { name: "Vegas duel", filter } });
    expectEnvelope(created, "create feed");
    expect([200, 201]).toContain(created.status);

    const invalid = await callRoute(POST!, "/api/me/feeds", { method: "POST", headers: { cookie }, body: { name: "Bad", filter: { driverMode: "SOMETIMES" } } });
    expectEnvelope(invalid, "invalid feed");
    expect(invalid.status).toBe(400);

    const dup = await callRoute(POST!, "/api/me/feeds", { method: "POST", headers: { cookie }, body: { name: "Vegas duel", filter } });
    expectEnvelope(dup, "dup feed");
    expect(errCode(dup)).toBe("CONFLICT");

    const list = await callRoute(GET!, "/api/me/feeds", { headers: { cookie } });
    expectEnvelope(list, "list feeds");
    const text = JSON.stringify(dataOf(list));
    expect(text).toContain("Vegas duel");
    expect(text).toContain("george-russell");

    const stored = await db.savedFeed.findFirst({ where: { user: { email }, name: "Vegas duel" } });
    expect(stored?.filter).toMatchObject({ drivers: filter.drivers, driverMode: "ANY" });
  });

  it("bookmark: create, idempotent/409 on repeat, unknown article → 404/400", async (ctx) => {
    if (scopeBlocked) return ctx.skip();
    const { POST, GET } = await route(ROUTES.bookmarks);
    const r = await callRoute(POST!, "/api/me/bookmarks", { method: "POST", headers: { cookie }, body: { articleId } });
    expectEnvelope(r, "bookmark");
    expect([200, 201]).toContain(r.status);
    const again = await callRoute(POST!, "/api/me/bookmarks", { method: "POST", headers: { cookie }, body: { articleId } });
    expectEnvelope(again, "bookmark again");
    expect([200, 201, 409]).toContain(again.status);
    expect(await db.bookmark.count({ where: { articleId, user: { email } } })).toBe(1);
    const unknown = await callRoute(POST!, "/api/me/bookmarks", { method: "POST", headers: { cookie }, body: { articleId: "qa-does-not-exist" } });
    expectEnvelope(unknown, "bookmark unknown");
    expect([400, 404]).toContain(unknown.status);
    if (GET) {
      const list = await callRoute(GET, "/api/me/bookmarks", { headers: { cookie } });
      expectEnvelope(list, "list bookmarks");
      expect(JSON.stringify(dataOf(list))).toContain(articleId);
    }
  });

  it("logout clears the session; /api/me → 401 afterwards", async (ctx) => {
    if (scopeBlocked) return ctx.skip();
    const { POST } = await route(ROUTES.logout);
    const out = await callRoute(POST!, "/api/auth/logout", { method: "POST", headers: { cookie } });
    expectEnvelope(out, "logout");
    const after = cookieHeaderFrom(out.res, cookie);
    const { GET } = await route(ROUTES.me);
    // the OLD cookie must also be invalid server-side (session row revoked), not just cleared client-side
    for (const c of [after, cookie]) {
      const me = await callRoute(GET!, "/api/me", { headers: { cookie: c } });
      expectEnvelope(me, "me after logout");
      // 401, or the documented 200 { user: null }
      if (me.status === 200) expect((me.body as { data: { user?: unknown } }).data.user ?? null).toBeNull();
      else expect(me.status).toBe(401);
      // and a protected endpoint must refuse
      const feeds = await callRoute((await route(ROUTES.feeds)).GET!, "/api/me/feeds", { headers: { cookie: c } });
      expect(feeds.status).toBe(401);
    }
  });
});
