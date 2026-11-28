import { expect, test, type APIRequestContext } from "@playwright/test";
import {
  apiGet,
  apiLoad,
  apiToken,
  apiUnloadIfOccupied,
  freeBays,
  loginViaUi,
  uniquePallet,
  type FloorState,
} from "./support/helpers";
import { API_BASE_URL, credentials } from "./support/env";

/**
 * Each test picks bays that are free at the time it runs and unloads anything it
 * loaded afterwards, so the suite can be repeated on the same database.
 */
let techToken: string;
const toCleanUp = new Set<string>();

test.beforeEach(async ({ request }) => {
  techToken = await apiToken(request, "TECHNICIAN");
});

test.afterEach(async ({ request }) => {
  for (const code of toCleanUp) await apiUnloadIfOccupied(request, techToken, code);
  toCleanUp.clear();
});

async function pickFreeBay(request: APIRequestContext, count = 1): Promise<string[]> {
  const free = await freeBays(request, techToken);
  test.skip(free.length < count, `Needs ${count} free bay(s); the database has ${free.length}.`);
  const picked = free.slice(-count);
  picked.forEach((c) => toCleanUp.add(c));
  return picked;
}

test("technician loads a pallet into a free bay, then unloads it", async ({ page, request }) => {
  const [bay] = await pickFreeBay(request);
  const pallet = uniquePallet("UI");
  await loginViaUi(page, "TECHNICIAN");
  const occupiedBefore = Number(await page.getByTestId("count-occupied").textContent());

  // Load from the bay panel so the destination is preselected.
  await page.getByTestId(`cell-${bay}`).click();
  await page.getByTestId("load-here").click();
  const form = page.getByTestId("load-form");
  await form.getByLabel("Pallet number").fill(pallet.pallet_number);
  await form.getByLabel("Barcode").fill(pallet.barcode);
  await form.getByLabel("Item / product").fill(pallet.product_name);
  await form.getByLabel("Quantity").fill(String(pallet.quantity));
  await expect(form.getByRole("textbox", { name: "Destination bay" })).toHaveValue(bay);
  await form.getByRole("button", { name: "Load to bay" }).click();

  await expect(page.getByText(`${pallet.pallet_number} moved from A1 to ${bay}.`)).toBeVisible();
  const cell = page.getByTestId(`cell-${bay}`);
  await expect(cell).toHaveAttribute("data-state", "occupied");
  await expect(cell).toHaveAccessibleName(`${bay}, occupied, pallet ${pallet.pallet_number}`);
  await expect(page.getByTestId("count-occupied")).toHaveText(String(occupiedBefore + 1));
  const details = page.getByTestId("pallet-details");
  await expect(details).toContainText(pallet.barcode);
  await expect(details).toContainText(pallet.product_name);
  await expect(details).toContainText(`${pallet.quantity} units`);
  await expect(details).toContainText(credentials("TECHNICIAN").username);

  // The API agrees with what the UI shows.
  const afterLoad = await apiGet<FloorState>(request, techToken, "/api/warehouse/");
  expect(afterLoad.locations.find((l) => l.code === bay)?.pallet?.pallet_number).toBe(pallet.pallet_number);

  // Unload with confirmation.
  await page.getByTestId("unload-button").click();
  const dialog = page.getByTestId("unload-dialog");
  await expect(dialog).toContainText(pallet.pallet_number);
  await dialog.getByRole("button", { name: "Unload to A1" }).click();

  await expect(page.getByText(`${pallet.pallet_number} returned from ${bay} to A1 and left stock.`)).toBeVisible();
  await expect(cell).toHaveAttribute("data-state", "free");
  await expect(page.getByTestId("panel-state")).toHaveText("Free");
  await expect(page.getByTestId("count-occupied")).toHaveText(String(occupiedBefore));
});

test("load form blocks invalid input before it reaches the API", async ({ page }) => {
  await loginViaUi(page, "TECHNICIAN");
  let loadRequests = 0;
  page.on("request", (r) => r.url().includes("/api/operations/load/") && loadRequests++);

  await page.getByTestId("open-load").click();
  const form = page.getByTestId("load-form");
  await form.getByLabel("Pallet number").fill("x");
  await form.getByLabel("Barcode").fill("12ab");
  await form.getByLabel("Quantity").fill("0");
  await form.getByRole("button", { name: "Load to bay" }).click();

  await expect(form.getByText("Use 3-20 letters, digits or hyphens")).toBeVisible();
  await expect(form.getByText("Barcode must be 8-14 digits")).toBeVisible();
  await expect(form.getByText("Enter the item or product name")).toBeVisible();
  await expect(form.getByText("Quantity must be a whole number from 1 to 9999")).toBeVisible();
  await expect(form.getByText("Choose a free storage bay")).toBeVisible();
  expect(loadRequests).toBe(0);
});

test("loading into a bay another session just filled shows a conflict and refreshes the map", async ({ page, request }) => {
  const [bay] = await pickFreeBay(request);
  await loginViaUi(page, "TECHNICIAN");
  await page.getByTestId(`cell-${bay}`).click();
  await page.getByTestId("load-here").click();
  const form = page.getByTestId("load-form");
  const pallet = uniquePallet("RACE");
  await form.getByLabel("Pallet number").fill(pallet.pallet_number);
  await form.getByLabel("Barcode").fill(pallet.barcode);
  await form.getByLabel("Item / product").fill(pallet.product_name);

  // Another technician fills the same bay while the dialog is open.
  const other = await apiLoad(request, techToken, bay, "OTHER");
  await form.getByRole("button", { name: "Load to bay" }).click();

  await expect(page.getByTestId("load-error")).toHaveText(`${bay} is already occupied by ${other.pallet_number}.`);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId(`cell-${bay}`)).toHaveAccessibleName(`${bay}, occupied, pallet ${other.pallet_number}`);
});

test("another session's load appears on an open map within 5 seconds", async ({ page, request }) => {
  const [bay] = await pickFreeBay(request);
  await loginViaUi(page, "AUDITOR");
  const cell = page.getByTestId(`cell-${bay}`);
  await expect(cell).toHaveAttribute("data-state", "free");

  const pallet = await apiLoad(request, techToken, bay, "SYNC");
  await expect(cell).toHaveAttribute("data-state", "occupied", { timeout: 5_000 });
  await expect(cell).toHaveAccessibleName(`${bay}, occupied, pallet ${pallet.pallet_number}`);
});

test("auditor has no stock controls and the API refuses their load", async ({ page, request }) => {
  await loginViaUi(page, "AUDITOR");
  await expect(page.getByTestId("open-load")).toHaveCount(0);

  const state = await apiGet<FloorState>(request, techToken, "/api/warehouse/");
  const occupied = state.locations.find((l) => l.pallet);
  const free = state.locations.find((l) => l.kind === "STORAGE" && !l.pallet);
  if (occupied) {
    await page.getByTestId(`cell-${occupied.code}`).click();
    await expect(page.getByTestId("pallet-details")).toBeVisible();
    await expect(page.getByTestId("unload-button")).toHaveCount(0);
  }
  if (free) {
    await page.getByTestId(`cell-${free.code}`).click();
    await expect(page.getByTestId("load-here")).toHaveCount(0);
  }

  // Hiding buttons is not the protection: the backend refuses the request itself.
  const auditorToken = await apiToken(request, "AUDITOR");
  const response = await request.post(`${API_BASE_URL}/api/operations/load/`, {
    headers: { Authorization: `Token ${auditorToken}` },
    data: { ...uniquePallet("AUD"), location: free?.code ?? "B2" },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).code).toBe("permission_denied");
});
