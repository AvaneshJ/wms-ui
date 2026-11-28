import { chromium, type FullConfig } from "@playwright/test";
import { API_BASE_URL, credentials } from "./env";

/**
 * Runs once before the suite:
 * 1. Fails fast with a clear message if credentials or the API are missing.
 * 2. Loads the UI once. The Vite dev server optimises dependencies on its first
 *    page load, which can take longer than a single test's timeout.
 */
export default async function globalSetup(config: FullConfig) {
  for (const role of ["ADMIN", "AUDITOR", "TECHNICIAN"] as const) credentials(role);

  const health = await fetch(`${API_BASE_URL}/health/`).catch(() => null);
  if (!health?.ok) {
    throw new Error(`API is not ready at ${API_BASE_URL}/health/. Start it before running the tests.`);
  }

  const baseURL = config.projects[0].use.baseURL!;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${baseURL}/login`, { timeout: 120_000 });
    await page.getByRole("button", { name: "Sign in" }).waitFor({ timeout: 120_000 });
  } catch (error) {
    throw new Error(`UI did not load at ${baseURL}: ${(error as Error).message}`);
  } finally {
    await browser.close();
  }
}
