import { defineConfig, devices } from "@playwright/test";

/**
 * E2E (QA agent). By default expects a server already running on :3100 (Lead runs it during integration):
 *   npx next dev -p 3100            # terminal 1
 *   npx playwright test             # terminal 2
 * Or let Playwright start it:  E2E_START_SERVER=1 npx playwright test
 * Override target with E2E_BASE_URL (e.g. a preview deployment).
 */
const PORT = 3100;
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
const startServer = process.env.E2E_START_SERVER === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: /.*\.spec\.ts$/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    // dev server compiles routes on first hit
    navigationTimeout: 30_000,
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile-pixel7", use: { ...devices["Pixel 7"] } },
  ],
  webServer: startServer
    ? {
        command: `npx next dev -p ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: true,
        timeout: 180_000,
        stdout: "pipe",
        stderr: "pipe",
      }
    : undefined,
});
