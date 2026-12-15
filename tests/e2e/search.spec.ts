import { expect, gotoOk, test } from "./fixtures";

test.describe("global search (command palette)", () => {
  test("Ctrl+K → type 'verstappen' → arrow to the driver → Enter opens the driver page", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard shortcut is desktop-only; mobile uses the search icon (next test)");
    await gotoOk(page, "/");
    await page.keyboard.press("Control+K");
    const dialog = page.getByRole("dialog", { name: /search/i });
    await expect(dialog).toBeVisible();
    const input = dialog.getByRole("combobox");
    await expect(input).toBeFocused();
    await input.fill("verstappen");

    const driverOption = dialog.getByRole("option", { name: /verstappen/i }).first();
    await expect(driverOption).toBeVisible({ timeout: 15_000 });

    // Arrow through options until the active descendant is the Verstappen driver result
    let found = false;
    for (let i = 0; i < 15 && !found; i++) {
      const activeId = await input.getAttribute("aria-activedescendant");
      if (activeId) {
        const txt = (await page.locator(`[id="${activeId}"]`).textContent()) ?? "";
        if (/verstappen/i.test(txt) && !/news|article/i.test(txt)) found = true;
      }
      if (!found) await page.keyboard.press("ArrowDown");
    }
    expect(found, "an option for driver Max Verstappen should be reachable with the arrow keys").toBe(true);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/drivers\/[^/?]*verstappen/i);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/verstappen/i);
    await expect(dialog).toHaveCount(0);
  });

  test("Escape closes the palette; '/' opens it", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard");
    await gotoOk(page, "/");
    await page.keyboard.press("/");
    const dialog = page.getByRole("dialog", { name: /search/i });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("mobile: search button opens the palette", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile");
    await gotoOk(page, "/");
    await page.getByRole("button", { name: /^search$/i }).first().click();
    await expect(page.getByRole("dialog", { name: /search/i })).toBeVisible();
  });

  test("no results is an explicit empty state, not a blank panel", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard");
    await gotoOk(page, "/");
    await page.keyboard.press("Control+K");
    const dialog = page.getByRole("dialog", { name: /search/i });
    await dialog.getByRole("combobox").fill("qqzzxxnotathing");
    await expect(dialog.getByText(/no (results|matches)/i)).toBeVisible({ timeout: 15_000 });
  });
});
