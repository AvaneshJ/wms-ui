import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, getToken, post, setToken, setUnauthorizedHandler } from "../api/client";
import type { Role, User } from "../api/types";

interface AuthState {
  user: User | null;
  /** True until the stored token has been checked against /api/auth/me/. */
  restoring: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [restoring, setRestoring] = useState(() => getToken() !== null);

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    if (!getToken()) return;
    api<User>("/api/auth/me/")
      .then(setUser)
      .catch(clearSession)
      .finally(() => setRestoring(false));
  }, [clearSession]);

  const login = useCallback(async (username: string, password: string) => {
    const result = await post<{ token: string; user: User }>("/api/auth/login/", { username, password });
    setToken(result.token);
    setUser(result.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await post("/api/auth/logout/");
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(() => ({ user, restoring, login, logout }), [user, restoring, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** UI mirror of the backend permission classes in accounts/permissions.py. */
export const can = {
  operateStock: (role?: Role) => role === "TECHNICIAN" || role === "ADMIN",
  viewDashboard: (role?: Role) => role === "AUDITOR" || role === "ADMIN",
  manageUsers: (role?: Role) => role === "ADMIN",
};
