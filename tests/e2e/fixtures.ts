/**
 * Shared E2E fixtures/helpers (QA). Selectors are role/label based on purpose — keep them that way.
 */
import { test as base, expect, type Page, type Response } from "@playwright/test";

/** The 8 primary sections (src/components/layout/nav-config.ts). */
export const SECTIONS = [
  { href: "/", label: "Home" },
  { href: "/news", label: "News" },
  { href: "/drivers", label: "Drivers" },
  { href: "/teams", label: "Teams" },
  { href: "/races", label: "Races" },
  { href: "/championships", label: /Championships|Champs/ },
  { href: "/live", label: "Live" },
  { href: "/experience", label: /3D Experience|^3D$/ },
] as const;

/** Console noise that is not an app bug. Keep this list SHORT and justified. */
const CONSOLE_ALLOW: RegExp[] = [
  /Download the React DevTools/i,
  /\[HMR\]|\[Fast Refresh\]/i,
  /WebGL.*(not supported|context lost|unavailable)/i, // headless GPU; the app must show a fallback instead
  /THREE\.WebGLRenderer: (A WebGL context could not be created|Error creating WebGL context)/i,
  /Failed to load resource: the server responded with a status of 404 \(Not Found\).*favicon/i,
];

export interface ConsoleIssue {
  type: string;
  text: string;
  url: string;
}

export const test = base.extend<{ consoleIssues: ConsoleIssue[] }>({
  consoleIssues: async ({ page }, provide) => {
    const issues: ConsoleIssue[] = [];
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      const text = m.text();
      if (CONSOLE_ALLOW.some((r) => r.test(text))) return;
      issues.push({ type: "console.error", text, url: page.url() });
    });
    page.on("pageerror", (e) => issues.push({ type: "pageerror", text: `${e.name}: ${e.message}`, url: page.url() }));
    await provide(issues);
  },
});

export { expect };

/** Navigate and assert the document responded < 400. Skips the test if the route has not landed (404). */
export async function gotoOk(page: Page, path: string, opts: { skipOn404?: boolean } = { skipOn404: true }): Promise<Response | null> {
  const res = await page.goto(path, { waitUntil: "domcontentloaded" });
  if (res && res.status() === 404 && opts.skipOn404) {
    test.skip(true, `route ${path} returned 404 (not landed yet)`);
  }
  expect(res?.status() ?? 0, `GET ${path}`).toBeLessThan(400);
  return res;
}

export const mainRegion = (page: Page) => page.locator("main").first();

/** The primary <nav> in the header (desktop bar). */
export const primaryNav = (page: Page) => page.locator("header").getByRole("navigation", { name: "Primary" }).first();

/** Open the mobile menu (src/components/layout/mobile-menu.tsx: toggle "Open menu" → dialog "Site menu"). */
export async function openMobileMenu(page: Page) {
  const btn = page.getByRole("button", { name: /^open menu$/i }).first();
  await expect(btn, "mobile menu toggle \"Open menu\"").toBeVisible();
  await btn.click();
  await expect(page.getByRole("dialog", { name: /site menu/i })).toBeVisible();
  return btn;
}

/** Lightweight a11y audit run in the page: unnamed buttons/links, href="#", images without alt. */
export async function auditA11y(page: Page) {
  return page.evaluate(() => {
    const visible = (el: Element) => {
      const r = (el as HTMLElement).getBoundingClientRect();
      const s = getComputedStyle(el as HTMLElement);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
    };
    const nameOf = (el: Element): string => {
      const aria = el.getAttribute("aria-label");
      if (aria && aria.trim()) return aria.trim();
      const by = el.getAttribute("aria-labelledby");
      if (by) {
        const t = by
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" ")
          .trim();
        if (t) return t;
      }
      const txt = (el.textContent ?? "").trim();
      if (txt) return txt;
      const title = el.getAttribute("title");
      if (title && title.trim()) return title.trim();
      const img = el.querySelector("img[alt], svg[aria-label], [role=img][aria-label]");
      return (img?.getAttribute("alt") ?? img?.getAttribute("aria-label") ?? "").trim();
    };
    const describe = (el: Element) => (el as HTMLElement).outerHTML.slice(0, 160);
    const buttons = [...document.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"]')].filter(visible);
    const links = [...document.querySelectorAll("a")].filter(visible);
    return {
      unnamedButtons: buttons.filter((b) => !nameOf(b) && !(b as HTMLInputElement).value).map(describe),
      unnamedLinks: links.filter((a) => !nameOf(a)).map(describe),
      deadLinks: links
        .filter((a) => {
          const h = a.getAttribute("href");
          return h === null || h === "" || h === "#" || h.startsWith("javascript:");
        })
        .map(describe),
      imagesWithoutAlt: [...document.querySelectorAll("img")].filter(visible).filter((i) => !i.hasAttribute("alt")).map(describe),
      buttonsChecked: buttons.length,
    };
  });
}

/** Find the first in-app link whose href starts with `prefix/` (e.g. a driver card on /drivers). */
export function firstEntityLink(page: Page, prefix: string) {
  return mainRegion(page).locator(`a[href^="${prefix}/"]`).first();
}

/** Unique, identifiable test email. global-teardown deletes users with this prefix. */
export const E2E_EMAIL_PREFIX = "qa-e2e-";
export function e2eCredentials() {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return { email: `${E2E_EMAIL_PREFIX}${id}@example.test`, password: `Qa-${id}-pw-${Math.random().toString(36).slice(2, 8)}` };
}
