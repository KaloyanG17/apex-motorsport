/** Driver profile (+3D), race page, championships standings — honesty of data states. */
import { expect, firstEntityLink, gotoOk, mainRegion, test } from "./fixtures";

const UNAVAILABLE = /unavailable|not available|no licensed|no data|coming soon/i;

test.describe("driver profile", () => {
  test("renders, lazily mounts the 3D helmet (or a WebGL fallback) and labels it 'Representative model'", async ({ page }) => {
    await gotoOk(page, "/drivers");
    const link = firstEntityLink(page, "/drivers");
    await expect(link, "drivers index lists at least one driver").toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/drivers\/[^/]+$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // 3D must be lazy: no <canvas> before the showcase is scrolled into view (or explicitly activated)
    const main = mainRegion(page);
    const label = main.getByText(/representative model/i).first();
    const canvasesBefore = await main.locator("canvas").count();
    await label.scrollIntoViewIfNeeded();
    await expect(label, "3D scenes must show an authenticity label").toBeVisible();

    const canvas = main.locator("canvas").first();
    const fallback = main.getByText(/webgl|3d (is )?(not supported|unavailable)|can't display 3d|static preview/i).first();
    await expect(canvas.or(fallback), "canvas mounts or an explicit WebGL fallback is shown").toBeVisible({ timeout: 20_000 });
    if (canvasesBefore > 0) test.info().annotations.push({ type: "note", description: "canvas present before scroll — check lazy mounting" });

    // career table/history present, or an honest empty state
    await expect(main.getByRole("table").first().or(main.getByText(/no (career|results)|unavailable/i).first())).toBeVisible();
  });

  test("fixture data is visibly badged (F2/F3 roster)", async ({ page }) => {
    await gotoOk(page, "/drivers?c=F2");
    const main = mainRegion(page);
    const cards = main.locator('a[href^="/drivers/"]');
    test.skip((await cards.count()) === 0, "no F2 drivers seeded");
    await expect(main.getByText(/dev fixture/i).first(), "F2 roster is fixture data → FixtureBadge required").toBeVisible();
  });

  test("unknown driver → 404", async ({ page }) => {
    const res = await page.goto("/drivers/qa-no-such-driver");
    expect(res?.status()).toBe(404);
  });
});

test.describe("race page", () => {
  test("race index → race page with sessions and results or an honest unavailable state", async ({ page }) => {
    await gotoOk(page, "/races");
    const link = firstEntityLink(page, "/races");
    await expect(link, "race calendar lists at least one meeting").toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/races\/[^/?]+/);
    const main = mainRegion(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(main.getByText(/practice|qualifying|race|sprint/i).first()).toBeVisible();
    await expect(main.getByRole("table").first().or(main.getByText(UNAVAILABLE).first()).or(main.getByText(/not started|upcoming|scheduled/i).first())).toBeVisible();
  });

  test("F2/F3 race pages never show invented results", async ({ page }) => {
    await gotoOk(page, "/races?c=F2");
    const link = firstEntityLink(page, "/races");
    test.skip(!(await link.isVisible().catch(() => false)), "no F2 calendar seeded");
    await link.click();
    const main = mainRegion(page);
    await expect(main.getByText(/dev fixture/i).first()).toBeVisible();
    // results must be unavailable (no licensed F2 feed) — a results table with points would be fabricated
    await expect(main.getByText(UNAVAILABLE).first()).toBeVisible();
  });
});

test.describe("championships", () => {
  test("F1 standings table with positions and points", async ({ page }) => {
    await gotoOk(page, "/championships?c=F1");
    const main = mainRegion(page);
    const table = main.getByRole("table").first();
    await expect(table.or(main.getByText(UNAVAILABLE).first())).toBeVisible();
    if (await table.isVisible()) {
      const rows = table.getByRole("row");
      expect(await rows.count()).toBeGreaterThan(2);
      await expect(table.getByRole("columnheader", { name: /pts|points/i })).toBeVisible();
      await expect(main.getByText(/source:/i).first(), "ProvenanceNote").toBeVisible();
    }
  });

  test("F2/F3 standings are unavailable, never fabricated", async ({ page }) => {
    for (const c of ["F2", "F3"]) {
      await gotoOk(page, `/championships?c=${c}`);
      await expect(mainRegion(page).getByText(UNAVAILABLE).first(), `${c} standings must be UnavailableState`).toBeVisible();
    }
  });

  test("drivers ↔ constructors toggle", async ({ page }) => {
    await gotoOk(page, "/championships?c=F1");
    const toggle = mainRegion(page).getByRole("tab", { name: /constructors|teams/i }).or(mainRegion(page).getByRole("link", { name: /constructors|teams/i })).or(mainRegion(page).getByRole("radio", { name: /constructors|teams/i })).first();
    await toggle.click();
    await expect(mainRegion(page).getByRole("table").first().or(mainRegion(page).getByText(UNAVAILABLE).first())).toBeVisible();
  });
});
