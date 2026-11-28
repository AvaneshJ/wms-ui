import { expect, test } from "@playwright/test";
import { apiLoad, apiToken, apiUnloadIfOccupied, freeBays, loginViaUi } from "./support/helpers";

test("find a pallet, see its history, jump to its bay, and find it again after dispatch", async ({ page, request }) => {
  const techToken = await apiToken(request, "TECHNICIAN");
  const free = await freeBays(request, techToken);
  test.skip(free.length === 0, "No free bay to load into.");
  const bay = free[0];
  const pallet = await apiLoad(request, techToken, bay, "FIND");

  try {
    await loginViaUi(page, "AUDITOR");
    await page.getByRole("link", { name: "Pallets" }).click();

    // Search by barcode fragment; the stored pallet shows its bay.
    await page.getByTestId("pallet-search").fill(pallet.barcode.slice(-7));
    const row = page.getByTestId(`pallet-row-${pallet.pallet_number}`);
    await expect(row).toContainText("In bay");
    await expect(row).toContainText(bay);
    await expect(page.getByTestId("pallet-count")).toHaveText("1 pallet");

    // Details drawer with history, then jump to the map.
    await row.getByRole("button", { name: pallet.pallet_number }).click();
    const drawer = page.getByTestId("pallet-drawer");
    await expect(drawer.getByTestId("pallet-movements")).toContainText(`A1 → ${bay}`);
    await drawer.getByRole("button", { name: `Show ${bay} on the map` }).click();
    await expect(page).toHaveURL(new RegExp(`/\\?bay=${bay}$`));
    await expect(page.getByTestId("panel-code")).toHaveText(bay);
    await expect(page.getByTestId("pallet-details")).toContainText(pallet.pallet_number);
  } finally {
    await apiUnloadIfOccupied(request, techToken, bay);
  }

  // After unloading, it is no longer in stock but stays searchable as dispatched.
  await page.goto("/pallets");
  await page.getByTestId("pallet-search").fill(pallet.pallet_number);
  await expect(page.getByTestId("pallet-count")).toHaveText("No pallets match.");
  // The segmented control hides its radio inputs; click the visible label, as a user would.
  await page.locator("label", { hasText: /^Dispatched$/ }).click();
  await expect(page.getByRole("radio", { name: "Dispatched" })).toBeChecked();
  const row = page.getByTestId(`pallet-row-${pallet.pallet_number}`);
  await expect(row).toContainText("Dispatched");
  await row.getByRole("button", { name: pallet.pallet_number }).click();
  const movements = page.getByTestId("pallet-movements");
  await expect(movements).toContainText(`A1 → ${bay}`);
  await expect(movements).toContainText(`${bay} → A1`);
});
