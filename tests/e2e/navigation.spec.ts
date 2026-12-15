import { SECTIONS, expect, gotoOk, openMobileMenu, primaryNav, test } from "./fixtures";

test.describe("primary navigation", () => {
  test("desktop: every section is reachable from the header nav and marks itself current", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop nav bar");
    await gotoOk(page, "/");
    for (const s of SECTIONS) {
      const nav = primaryNav(page);
      await nav.getByRole("link", { name: s.label }).first().click();
      await expect.poll(() => new URL(page.url()).pathname).toBe(s.href);
      await expect(primaryNav(page).locator('a[aria-current="page"]')).toHaveCount(1);
      // every section renders a top-level heading (or a 404 would show "not found")
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await expect(page.getByText(/this page could not be found/i)).toHaveCount(0);
    }
  });

  test("mobile: menu opens, lists all 8 sections, navigates and closes", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile menu");
    await gotoOk(page, "/");
    for (const s of SECTIONS.slice(1)) {
      const btn = await openMobileMenu(page);
      await expect(btn).toHaveAttribute("aria-expanded", "true");
      const menu = page.getByRole("dialog", { name: /site menu/i });
      for (const any of SECTIONS) await expect(menu.getByRole("link", { name: any.label }).first()).toBeVisible();
      await menu.getByRole("link", { name: s.label }).first().click();
      await expect.poll(() => new URL(page.url()).pathname).toBe(s.href);
      await expect(page.getByRole("dialog")).toHaveCount(0); // menu closed after navigation
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    }
  });

  test("mobile: Escape closes the menu and returns focus to the toggle", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile menu");
    await gotoOk(page, "/");
    const btn = await openMobileMenu(page);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: /site menu/i })).toHaveCount(0);
    await expect(btn).toHaveAttribute("aria-expanded", "false");
    await expect(btn).toBeFocused();
  });

  test("championship scope (?c=) is kept when switching sections", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop nav bar");
    await gotoOk(page, "/news?c=F2");
    await primaryNav(page).getByRole("link", { name: "Drivers" }).first().click();
    await expect(page).toHaveURL(/\/drivers\?.*c=F2/);
  });

  test("unknown route renders the branded not-found page with a way home", async ({ page }) => {
    const res = await page.goto("/qa-definitely-not-a-page");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("link", { name: /home|back/i }).first()).toBeVisible();
  });
});
