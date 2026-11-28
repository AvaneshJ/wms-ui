import { expect, test } from "@playwright/test";
import { loginViaUi } from "./support/helpers";

test("3D view shows every bay and follows the plan-view selection", async ({ page }) => {
  await loginViaUi(page, "AUDITOR");
  const stage = page.getByTestId("warehouse-3d");
  await expect(stage.locator("canvas")).toBeVisible();

  // Each bay has a text label in the 3D view, so state is not shown by colour alone.
  const labels = stage.locator("[data-state]");
  await expect(labels).toHaveCount(25);
  await expect(stage.locator('[data-state="transfer"]')).toContainText("A1");

  const occupiedCells = await page.locator('[data-testid^="cell-"][data-state="occupied"]').count();
  await expect(stage.locator('[data-state="occupied"]')).toHaveCount(occupiedCells);

  // Selecting in the plan view highlights the same bay in 3D.
  await page.getByTestId("cell-C3").click();
  await expect(stage.locator("[data-selected]")).toHaveCount(1);
  await expect(stage.locator("[data-selected]")).toContainText("C3");
});

test.describe("phone screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("plan view comes first, 3D is opt-in and nothing scrolls sideways", async ({ page }) => {
    await loginViaUi(page, "TECHNICIAN");
    await expect(page.locator('[data-testid^="cell-"]')).toHaveCount(25);
    await expect(page.getByTestId("warehouse-3d")).toHaveCount(0);
    await expect(page.getByTestId("open-load")).toBeVisible();

    await page.getByTestId("cell-B2").tap();
    await expect(page.getByTestId("panel-code")).toHaveText("B2");

    await page.getByTestId("toggle-3d").click();
    await expect(page.getByTestId("warehouse-3d")).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
