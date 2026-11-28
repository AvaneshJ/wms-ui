import { defineConfig, devices } from "@playwright/test";

/**
 * The evaluator starts the UI and API itself, so there is no `webServer` block.
 * Targets: UI_BASE_URL (or BASE_URL) for the browser, API_BASE_URL for test setup calls.
 */
const jsonOutput = process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || "test-results/results.json";

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/support/global-setup.ts",
  // Tests share one database, so they run one at a time to keep state predictable.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"], ["json", { outputFile: jsonOutput }]],
  use: {
    baseURL: process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
