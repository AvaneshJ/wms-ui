import { expect, test } from "@playwright/test";
import { apiGet, apiToken, loginViaUi } from "./support/helpers";

interface WarehouseState {
  counts: { occupied: number; free: number };
  locations: { code: string; kind: string; pallet: { pallet_number: string } | null }[];
}

test.describe("Sign-in and role-based navigation", () => {
  test("rejects a wrong password with a visible error", async ({ page }) => {
    await page.goto("/login");
    // A made-up account: repeated runs must never trip the real users' failed-login lockout.
    await page.getByLabel("Username").fill(`e2e-nobody-${Date.now()}`);
    await page.getByLabel("Password").fill("definitely-not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByTestId("login-error")).toHaveText("Incorrect username or password.");
    await expect(page).toHaveURL(/\/login$/);
  });

  const expectedNav = {
    ADMIN: ["Floor map", "Pallets", "Shuttle", "Dashboard", "Users"],
    AUDITOR: ["Floor map", "Pallets", "Shuttle", "Dashboard"],
    TECHNICIAN: ["Floor map", "Pallets", "Shuttle"],
  } as const;

  for (const role of ["ADMIN", "AUDITOR", "TECHNICIAN"] as const) {
    test(`${role.toLowerCase()} sees exactly the pages for their role`, async ({ page }) => {
      await loginViaUi(page, role);
      const nav = page.getByRole("navigation", { name: "Main" }).getByRole("link");
      await expect(nav).toHaveText([...expectedNav[role]]);
    });
  }

  test("technician is blocked from the dashboard URL", async ({ page }) => {
    await loginViaUi(page, "TECHNICIAN");
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Not available for your role" })).toBeVisible();
  });
});

test.describe("Floor map", () => {
  test("shows all 25 locations matching the API, with A1 as transfer point", async ({ page, request }) => {
    const token = await apiToken(request, "AUDITOR");
    const state = await apiGet<WarehouseState>(request, token, "/api/warehouse/");

    await loginViaUi(page, "AUDITOR");
    await expect(page.getByTestId("map-legend")).toBeVisible();
    await expect(page.locator('[data-testid^="cell-"]')).toHaveCount(25);
    await expect(page.getByTestId("cell-A1")).toHaveAttribute("data-state", "transfer");
    await expect(page.getByTestId("count-occupied")).toHaveText(String(state.counts.occupied));
    await expect(page.getByTestId("count-free")).toHaveText(String(state.counts.free));

    // Every storage cell shows the same state as the API, as text and data attribute.
    for (const loc of state.locations.filter((l) => l.kind === "STORAGE")) {
      const cell = page.getByTestId(`cell-${loc.code}`);
      await expect(cell).toHaveAttribute("data-state", loc.pallet ? "occupied" : "free");
      await expect(cell).toContainText(loc.pallet ? "OCC" : "FREE");
    }

    // Selecting an occupied bay shows its pallet.
    const occupied = state.locations.find((l) => l.pallet);
    test.skip(!occupied, "No occupied bay in this database to inspect.");
    await page.getByTestId(`cell-${occupied!.code}`).click();
    await expect(page.getByTestId("panel-code")).toHaveText(occupied!.code);
    await expect(page.getByTestId("pallet-details")).toContainText(occupied!.pallet!.pallet_number);
  });
});
