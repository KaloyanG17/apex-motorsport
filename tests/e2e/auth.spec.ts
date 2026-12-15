/** Auth flow through the real server: UI + HTTP API (cookies handled by the browser context). */
import { e2eCredentials, expect, gotoOk, test } from "./fixtures";

test.describe.configure({ mode: "serial" });

test("UI: sign up → account page → sign out → account redirects to login → sign in", async ({ page }) => {
  const { email, password } = e2eCredentials();
  await gotoOk(page, "/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).not.toHaveURL(/\/signup/);

  await gotoOk(page, "/account");
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Preferences" })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(async () => (await page.request.get("/api/me")).json().then((b) => b?.data?.user ?? null)).toBeNull();
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account/);
});

test("UI: wrong password shows an inline error, no redirect", async ({ page }) => {
  const { email, password } = e2eCredentials();
  const r = await page.request.post("/api/auth/signup", { data: { email, password } });
  expect(r.ok()).toBe(true);
  await page.context().clearCookies();
  await gotoOk(page, "/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password + "x");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("API: signup → me → saved feed (validated) → bookmark guard → logout", async ({ request }) => {
  const { email, password } = e2eCredentials();
  const su = await request.post("/api/auth/signup", { data: { email, password, displayName: "QA E2E" } });
  expect(su.status()).toBeLessThan(300);
  expect((await su.headers())["set-cookie"] ?? "").toMatch(/httponly/i);

  const me = await (await request.get("/api/me")).json();
  expect(JSON.stringify(me.data)).toContain(email);

  const filter = { drivers: ["max-verstappen", "george-russell"], meetings: ["f1-2025-las-vegas"], championships: ["F1"] };
  const created = await request.post("/api/me/feeds", { data: { name: "QA Vegas", filter } });
  expect(created.status()).toBeLessThan(300);
  const bad = await request.post("/api/me/feeds", { data: { name: "QA bad", filter: { driverMode: "SOMETIMES" } } });
  expect(bad.status()).toBe(400);
  const list = await (await request.get("/api/me/feeds")).json();
  expect(JSON.stringify(list.data)).toContain("QA Vegas");

  const bm = await request.post("/api/me/bookmarks", { data: { articleId: "qa-not-an-article" } });
  expect([400, 404]).toContain(bm.status());

  await request.post("/api/auth/logout");
  const after = await (await request.get("/api/me")).json();
  expect(after.data?.user ?? null).toBeNull();
  expect((await request.get("/api/me/feeds")).status()).toBe(401);
});

test("protected API rejects cross-site POST without a session", async ({ playwright, baseURL }) => {
  const anon = await playwright.request.newContext({ baseURL });
  const r = await anon.post("/api/me/feeds", { data: { name: "x", filter: {} } });
  expect(r.status()).toBe(401);
  await anon.dispose();
});
