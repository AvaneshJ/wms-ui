import { expect, test } from "@playwright/test";
import { apiToken, loginViaUi, submitLogin } from "./support/helpers";
import { API_BASE_URL, credentials } from "./support/env";

/**
 * Each run creates a uniquely named user. Users are never deleted (by design),
 * so repeated runs leave deactivated e2e_* accounts behind; they cannot sign in.
 */
test("admin creates a technician, changes their role, then removes their access", async ({ page, browser }) => {
  const stamp = Date.now().toString(36);
  const username = `e2e_tech_${stamp}`;
  const password = `E2e-pass-${stamp}`;

  await loginViaUi(page, "ADMIN");
  await page.getByRole("link", { name: "Users" }).click();

  // The admin's own row cannot remove its own access.
  const myRow = page.getByTestId(`user-row-${credentials("ADMIN").username}`);
  await expect(myRow).toContainText("(you)");
  await expect(myRow.getByRole("button", { name: "Remove access" })).toHaveCount(0);

  // Create
  await page.getByTestId("open-create-user").click();
  const form = page.getByTestId("create-user-form");
  await form.getByLabel("Username").fill(username);
  await form.getByLabel(/^Password/).fill(password);
  await form.getByLabel("Confirm password").fill(password);
  await form.getByRole("button", { name: "Create user" }).click();
  await expect(page.getByText(`${username} can now sign in as Technician.`)).toBeVisible();
  const row = page.getByTestId(`user-row-${username}`);
  await expect(row.getByTestId("user-access")).toHaveText("Active");

  // The new user signs in elsewhere and gets technician features.
  const other = await browser.newContext();
  const userPage = await other.newPage();
  await submitLogin(userPage, username, password);
  await expect(userPage.getByTestId("current-role")).toHaveText("Technician");
  await expect(userPage.getByTestId("open-load")).toBeVisible();

  // Role change signs them out; after signing in again they are an auditor.
  await row.getByRole("textbox", { name: `Role for ${username}` }).click();
  await page.getByRole("option", { name: "Auditor" }).click();
  await expect(page.getByText(`${username} is now Auditor and was signed out.`)).toBeVisible();
  await userPage.reload();
  await expect(userPage).toHaveURL(/\/login$/);
  await submitLogin(userPage, username, password);
  await expect(userPage.getByTestId("current-role")).toHaveText("Auditor");
  await expect(userPage.getByTestId("open-load")).toHaveCount(0);

  // Remove access: their session ends and they can no longer sign in.
  await row.getByRole("button", { name: "Remove access" }).click();
  await page.getByTestId("access-dialog").getByRole("button", { name: "Remove access" }).click();
  await expect(row.getByTestId("user-access")).toHaveText("No access");
  await userPage.reload();
  await expect(userPage).toHaveURL(/\/login$/);
  await submitLogin(userPage, username, password);
  await expect(userPage.getByTestId("login-error")).toHaveText("Incorrect username or password.");
  await other.close();
});

test("create-user form checks passwords before submitting", async ({ page }) => {
  await loginViaUi(page, "ADMIN");
  await page.goto("/users");
  await page.getByTestId("open-create-user").click();
  const form = page.getByTestId("create-user-form");
  await form.getByLabel("Username").fill("has space");
  await form.getByLabel(/^Password/).fill("short");
  await form.getByLabel("Confirm password").fill("different");
  await form.getByRole("button", { name: "Create user" }).click();
  await expect(form.getByText("Use 3-150 letters, digits")).toBeVisible();
  await expect(form.getByText("Use at least 8 characters")).toBeVisible();
  await expect(form.getByText("Passwords do not match")).toBeVisible();
});

test("only admins can use user administration", async ({ page, request }) => {
  await loginViaUi(page, "AUDITOR");
  await page.goto("/users");
  await expect(page.getByRole("heading", { name: "Not available for your role" })).toBeVisible();

  for (const role of ["AUDITOR", "TECHNICIAN"] as const) {
    const token = await apiToken(request, role);
    const response = await request.get(`${API_BASE_URL}/api/users/`, { headers: { Authorization: `Token ${token}` } });
    expect(response.status(), role).toBe(403);
  }
});
