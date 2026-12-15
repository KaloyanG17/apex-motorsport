/** Cross-page smoke: no console errors, lightweight a11y (named buttons/links, no href="#", img alt). */
import { auditA11y, expect, gotoOk, test } from "./fixtures";

const KEY_PAGES = ["/", "/news", "/drivers", "/teams", "/races", "/championships", "/live", "/experience", "/login", "/signup"];

for (const path of KEY_PAGES) {
  test(`no console errors on ${path}`, async ({ page, consoleIssues }) => {
    await gotoOk(page, path);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    await page.mouse.wheel(0, 4000); // trigger lazy/below-the-fold components
    await page.waitForTimeout(1000);
    expect(consoleIssues, JSON.stringify(consoleIssues, null, 2)).toEqual([]);
  });

  test(`a11y smoke on ${path}`, async ({ page }) => {
    await gotoOk(page, path);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const a = await auditA11y(page);
    expect(a.unnamedButtons, "every visible button needs an accessible name").toEqual([]);
    expect(a.unnamedLinks, "every visible link needs an accessible name").toEqual([]);
    expect(a.deadLinks, 'no dead links (href="#", empty, javascript:)').toEqual([]);
    expect(a.imagesWithoutAlt, "images need alt (alt=\"\" for decorative)").toEqual([]);
    await expect(page.locator("html")).toHaveAttribute("lang", /.+/);
    expect(await page.title()).not.toMatch(/create next app/i);
  });
}

test("keyboard: skip link or focusable first control", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard");
  await gotoOk(page, "/");
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return el ? { tag: el.tagName, text: (el.textContent ?? "").trim(), href: el.getAttribute("href") } : null;
  });
  expect(focused?.tag).toMatch(/^(A|BUTTON)$/);
  test.info().annotations.push({ type: "first-tab", description: JSON.stringify(focused) });
});

test("mobile: no horizontal overflow on key pages", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile only");
  for (const path of ["/", "/news", "/drivers", "/championships", "/live"]) {
    await gotoOk(page, path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} horizontal overflow px`).toBeLessThanOrEqual(1);
  }
});
