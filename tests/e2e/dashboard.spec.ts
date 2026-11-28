import { expect, test } from "@playwright/test";
import { apiGet, apiLoad, apiToken, apiUnloadIfOccupied, freeBays, loginViaUi, type FloorState } from "./support/helpers";
import { API_BASE_URL } from "./support/env";

test("dashboard figures match the live floor and the chart covers 7 days", async ({ page, request }) => {
  const token = await apiToken(request, "AUDITOR");
  const floor = await apiGet<FloorState>(request, token, "/api/warehouse/");

  await loginViaUi(page, "AUDITOR");
  await page.getByRole("link", { name: "Dashboard" }).click();

  await expect(page.getByTestId("stat-occupied")).toHaveText(String(floor.counts.occupied));
  await expect(page.getByTestId("stat-free")).toHaveText(String(floor.counts.free));

  const rows = page.getByTestId("history-table").locator("tbody tr");
  await expect(rows).toHaveCount(7);
  // Today's history value is defined as the current state, so it equals the map.
  const today = page.getByTestId("history-table").locator("tbody tr[data-today]");
  await expect(today.locator("td").nth(1)).toHaveText(String(floor.counts.occupied));
  await expect(today.locator("td").nth(2)).toHaveText(String(floor.counts.free));
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
});

test("a technician's load shows up in the auditor's figures and movement log", async ({ page, request }) => {
  const techToken = await apiToken(request, "TECHNICIAN");
  const free = await freeBays(request, techToken);
  test.skip(free.length === 0, "No free bay to load into.");
  const bay = free[0];

  await loginViaUi(page, "AUDITOR");
  await page.goto("/dashboard");
  const before = Number(await page.getByTestId("stat-occupied").textContent());

  try {
    const pallet = await apiLoad(request, techToken, bay, "DASH");
    await page.reload();
    await expect(page.getByTestId("stat-occupied")).toHaveText(String(before + 1));
    const logRow = page.getByTestId("movements-table").locator("tbody tr").first();
    await expect(logRow).toContainText(pallet.pallet_number);
    await expect(logRow).toContainText(`A1 → ${bay}`);
    await expect(logRow).toContainText("Load");
  } finally {
    await apiUnloadIfOccupied(request, techToken, bay);
  }
});

test("dashboard data is refused to technicians by the API", async ({ request }) => {
  const techToken = await apiToken(request, "TECHNICIAN");
  for (const path of ["/api/dashboard/summary/", "/api/dashboard/occupancy-history/", "/api/movements/"]) {
    const response = await request.get(`${API_BASE_URL}${path}`, { headers: { Authorization: `Token ${techToken}` } });
    expect(response.status(), path).toBe(403);
  }
});
