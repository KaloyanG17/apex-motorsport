/** Live page must be honest: the badge mirrors /api/live/status, LIVE only when the API says so. */
import { expect, gotoOk, mainRegion, test } from "./fixtures";

test("live page badge matches /api/live/status (never LIVE unless the API says LIVE)", async ({ page, request }) => {
  const api = await request.get("/api/live/status");
  test.skip(api.status() === 404, "/api/live/status not landed");
  const body = (await api.json()) as { ok: boolean; data?: { mode: "LIVE" | "HISTORICAL" | "UNAVAILABLE"; sessionName?: string } };
  const mode = body.ok ? body.data!.mode : "UNAVAILABLE";

  await gotoOk(page, "/live");
  const main = mainRegion(page);
  if (mode === "LIVE") {
    await expect(main.getByText(/^live$/i).first()).toBeVisible();
  } else {
    await expect(main.getByText(mode === "HISTORICAL" ? /historical|replay|last session|latest completed/i : /unavailable|no session/i).first()).toBeVisible();
    // the uppercase "LIVE" badge text must not appear in main content (nav "Live" link is outside <main>)
    await expect(main.getByText("LIVE", { exact: true }), "no LIVE badge when the session is not live").toHaveCount(0);
    await expect(main.locator('[aria-label="session live"]')).toHaveCount(0);
  }
  await expect(main.getByText(/source:/i).first(), "ProvenanceNote with last-updated time").toBeVisible();
});

test("header live indicator agrees with the status API", async ({ page, request }) => {
  const api = await request.get("/api/live/status");
  test.skip(api.status() === 404, "/api/live/status not landed");
  const body = (await api.json()) as { ok: boolean; data?: { mode: string } };
  await gotoOk(page, "/");
  if (!body.ok || body.data!.mode !== "LIVE") {
    await expect(page.locator('[aria-label="session live"]')).toHaveCount(0);
  }
});

test("telemetry replay is labelled as historical data", async ({ page }) => {
  await gotoOk(page, "/experience/telemetry");
  const main = mainRegion(page);
  await expect(main.getByText(/historical|replay|recorded|lap \d+/i).first()).toBeVisible();
  await expect(main.getByText("LIVE", { exact: true })).toHaveCount(0);
});
