import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { API_BASE_URL, credentials, type RoleKey } from "./env";

/** Sign in through the real login form. */
export async function loginViaUi(page: Page, role: RoleKey) {
  const { username, password } = credentials(role);
  await submitLogin(page, username, password);
  await expect(page.getByTestId("current-user")).toHaveText(username);
}

/** Fill and submit the login form without asserting the outcome. */
export async function submitLogin(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

const tokenCache = new Map<RoleKey, string>();

/** Get an API token directly, for test setup and backend assertions. Cached per role. */
export async function apiToken(request: APIRequestContext, role: RoleKey): Promise<string> {
  const cached = tokenCache.get(role);
  if (cached) return cached;
  const response = await request.post(`${API_BASE_URL}/api/auth/login/`, { data: credentials(role) });
  expect(response.ok(), `API login as ${role} failed with ${response.status()}`).toBeTruthy();
  const token: string = (await response.json()).token;
  tokenCache.set(role, token);
  return token;
}

export interface FloorState {
  counts: { occupied: number; free: number };
  locations: { code: string; kind: string; pallet: { id: number; pallet_number: string } | null }[];
}

/** Codes of free storage bays right now, read from the API. */
export async function freeBays(request: APIRequestContext, token: string): Promise<string[]> {
  const state = await apiGet<FloorState>(request, token, "/api/warehouse/");
  return state.locations.filter((l) => l.kind === "STORAGE" && !l.pallet).map((l) => l.code);
}

/** Unique, valid pallet data so repeated runs on the same database never collide. */
export function uniquePallet(tag: string) {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 90 + 10)}`; // 15 digits
  return {
    pallet_number: `E2E-${tag}-${stamp.slice(-6)}`.toUpperCase(),
    barcode: stamp.slice(-13),
    product_name: `E2E ${tag} test goods`,
    quantity: 12,
  };
}

export async function apiLoad(request: APIRequestContext, token: string, location: string, tag = "API") {
  const pallet = uniquePallet(tag);
  const response = await request.post(`${API_BASE_URL}/api/operations/load/`, {
    headers: { Authorization: `Token ${token}` },
    data: { ...pallet, location },
  });
  expect(response.status(), `load into ${location}`).toBe(201);
  return pallet;
}

/** Best-effort cleanup: unload a bay if it is still occupied. */
export async function apiUnloadIfOccupied(request: APIRequestContext, token: string, location: string) {
  await request.post(`${API_BASE_URL}/api/operations/unload/`, {
    headers: { Authorization: `Token ${token}` },
    data: { location },
  });
}

export async function apiGet<T>(request: APIRequestContext, token: string, path: string): Promise<T> {
  const response = await request.get(`${API_BASE_URL}${path}`, { headers: { Authorization: `Token ${token}` } });
  expect(response.ok(), `GET ${path} failed with ${response.status()}`).toBeTruthy();
  return response.json();
}
