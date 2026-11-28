/**
 * Credentials and URLs come only from environment variables.
 * Nothing secret is stored in the repository.
 */
export type RoleKey = "ADMIN" | "AUDITOR" | "TECHNICIAN";

const DEFAULT_USERNAMES: Record<RoleKey, string> = {
  ADMIN: "demo_admin",
  AUDITOR: "demo_auditor",
  TECHNICIAN: "demo_technician",
};

export function credentials(role: RoleKey): { username: string; password: string } {
  const password = process.env[`EVAL_${role}_PASSWORD`];
  if (!password) {
    throw new Error(`EVAL_${role}_PASSWORD is not set. See .env.example for the variables the tests need.`);
  }
  return { username: process.env[`EVAL_${role}_USERNAME`] || DEFAULT_USERNAMES[role], password };
}

export const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");
