/**
 * News multi-filter, driven through the UI. URL format: src/lib/url-state/news-filter.ts
 *   /news?drivers=a,b&meetings=f1-2025-las-vegas&driverMode=ALL
 * Requires seeded drivers (max-verstappen, george-russell) and an F1 Las Vegas meeting.
 */
import { expect, gotoOk, mainRegion, test, type ConsoleIssue } from "./fixtures";
import type { Page } from "@playwright/test";

/** Open the picker for one filter category and choose an option by visible name. */
async function pick(page: Page, category: RegExp, query: string, option: RegExp) {
  const main = mainRegion(page);
  // Pattern A: an always-visible combobox labelled by the category
  let input = main.getByRole("combobox", { name: category }).first();
  if (!(await input.isVisible().catch(() => false))) {
    // Pattern B: a trigger button that opens a popover/dialog with a search field
    const trigger = main.getByRole("button", { name: category }).first();
    if (!(await trigger.isVisible().catch(() => false))) {
      // Pattern C (mobile): filters live behind a "Filters" sheet
      await page.getByRole("button", { name: /^filters?\b/i }).first().click();
    }
    await page.getByRole("button", { name: category }).first().click();
    input = page.getByRole("combobox").or(page.getByRole("searchbox")).or(page.getByPlaceholder(/search/i)).last();
  }
  await input.fill(query);
  const opt = page.getByRole("option", { name: option }).or(page.getByRole("checkbox", { name: option })).or(page.getByRole("menuitemcheckbox", { name: option })).first();
  await expect(opt, `option ${option} for ${category}`).toBeVisible({ timeout: 15_000 });
  await opt.click();
  await page.keyboard.press("Escape").catch(() => undefined);
}

/** Active-filter chip for an entity: a remove button named e.g. "Remove Max Verstappen". */
const chipRemove = (page: Page, name: RegExp) => page.getByRole("button", { name: new RegExp(`remove.*${name.source}`, "i") }).first();

/** Reads the result count (e.g. "128 articles", "12 results", "3 stories"). */
async function resultCount(page: Page): Promise<number> {
  const el = mainRegion(page).getByText(/\b[\d,]+\s+(articles?|results?|stories|story)\b/i).first();
  await expect(el, "a visible result count").toBeVisible();
  const m = ((await el.textContent()) ?? "").match(/([\d,]+)/);
  return Number(m![1].replace(/,/g, ""));
}

const url = (page: Page) => new URL(page.url());
const listParam = (page: Page, k: string) => (url(page).searchParams.get(k) ?? "").split(",").filter(Boolean);

test.describe("news multi-filter", () => {
  test("select two drivers + a race → chips, count and URL update; reload keeps state; remove a chip", async ({ page }) => {
    await gotoOk(page, "/news");
    const initial = await resultCount(page);

    await pick(page, /drivers?/i, "Verstappen", /max verstappen/i);
    await expect(chipRemove(page, /verstappen/)).toBeVisible();
    await expect.poll(() => listParam(page, "drivers")).toContain("max-verstappen");

    await pick(page, /drivers?/i, "Russell", /george russell/i);
    await expect(chipRemove(page, /russell/)).toBeVisible();
    await expect.poll(() => listParam(page, "drivers").sort()).toEqual(["george-russell", "max-verstappen"]);
    const twoDrivers = await resultCount(page);
    expect(twoDrivers).toBeLessThanOrEqual(initial);

    await pick(page, /races?|meetings?|events?|grand prix/i, "Las Vegas", /las vegas/i);
    await expect(chipRemove(page, /las vegas/)).toBeVisible();
    await expect.poll(() => listParam(page, "meetings").join(",")).toMatch(/f1-\d{4}-las-vegas/);
    const withRace = await resultCount(page);
    expect(withRace, "adding a race (AND across categories) can only narrow").toBeLessThanOrEqual(twoDrivers);

    // every visible article card is about Verstappen OR Russell (headline/tags)
    // — soft check; tags may be rendered as chips/links on the card
    const cards = mainRegion(page).getByRole("article");
    const n = Math.min(await cards.count(), 5);
    for (let i = 0; i < n; i++) await expect(cards.nth(i)).toContainText(/verstappen|russell/i);

    // reload preserves state
    const before = page.url();
    await page.reload();
    expect(page.url()).toBe(before);
    await expect(chipRemove(page, /verstappen/)).toBeVisible();
    await expect(chipRemove(page, /russell/)).toBeVisible();
    await expect(chipRemove(page, /las vegas/)).toBeVisible();
    expect(await resultCount(page)).toBe(withRace);

    // remove one chip
    await chipRemove(page, /russell/).click();
    await expect(chipRemove(page, /russell/)).toHaveCount(0);
    await expect.poll(() => listParam(page, "drivers")).toEqual(["max-verstappen"]);
  });

  test("ANY → ALL narrows results and is reflected in the URL", async ({ page }) => {
    await gotoOk(page, "/news?drivers=max-verstappen,george-russell");
    const anyCount = await resultCount(page);
    // mode toggle: radio/segmented/switch labelled "All" near the driver filter
    const all = mainRegion(page)
      .getByRole("radio", { name: /^all\b/i })
      .or(mainRegion(page).getByRole("button", { name: /match all|^all$/i }))
      .or(mainRegion(page).getByRole("switch", { name: /all/i }))
      .first();
    await all.click();
    await expect.poll(() => url(page).searchParams.get("driverMode")).toBe("ALL");
    const allCount = await resultCount(page);
    expect(allCount).toBeLessThanOrEqual(anyCount);
    await page.reload();
    expect(url(page).searchParams.get("driverMode")).toBe("ALL");
  });

  test("filtered empty state offers a way out (clear filters)", async ({ page }) => {
    await gotoOk(page, "/news?drivers=max-verstappen&excludeDrivers=max-verstappen");
    await expect(mainRegion(page).getByText(/no (articles|results|stories)|nothing matches/i).first()).toBeVisible();
    const clear = mainRegion(page).getByRole("button", { name: /clear|reset/i }).or(mainRegion(page).getByRole("link", { name: /clear|reset/i })).first();
    await clear.click();
    await expect.poll(() => url(page).searchParams.get("drivers")).toBeNull();
  });

  test("article cards link out to the publisher with attribution", async ({ page }) => {
    await gotoOk(page, "/news");
    const cards = mainRegion(page).getByRole("article");
    test.skip((await cards.count()) === 0, "no articles ingested yet");
    const link = cards.first().locator('a[href^="http"]').first();
    await expect(link).toHaveAttribute("href", /^https?:\/\/(?!localhost)/);
    const rel = (await link.getAttribute("rel")) ?? "";
    expect(rel, "external links need rel=noopener/noreferrer").toMatch(/noopener|noreferrer/);
  });

  test("invalid filter params don't crash the page", async ({ page, consoleIssues }: { page: Page; consoleIssues: ConsoleIssue[] }) => {
    const res = await page.goto("/news?driverMode=SOMETIMES&minRelevance=7&c=F9&from=yesterday");
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(consoleIssues.filter((i) => i.type === "pageerror")).toEqual([]);
  });
});
