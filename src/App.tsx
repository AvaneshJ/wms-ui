import { Center, Loader } from "@mantine/core";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";

import { can, useAuth } from "./auth/AuthContext";
import type { Role } from "./api/types";
import { AppLayout } from "./components/AppLayout";
import { LoginPage } from "./pages/LoginPage";
import { MapPage } from "./pages/MapPage";
import { ShuttlePage } from "./pages/ShuttlePage";
import { PalletsPage } from "./pages/PalletsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { UsersPage } from "./pages/UsersPage";
import { ForbiddenPage } from "./pages/ForbiddenPage";

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, restoring } = useAuth();
  const location = useLocation();
  if (restoring) {
    return (
      <Center h="100vh">
        <Loader size="sm" />
      </Center>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

function RequireRole({ allow, children }: { allow: (role?: Role) => boolean; children: ReactNode }) {
  const { user } = useAuth();
  return allow(user?.role) ? <>{children}</> : <ForbiddenPage />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<MapPage />} />
        <Route path="shuttle" element={<ShuttlePage />} />
        <Route path="pallets" element={<PalletsPage />} />
        <Route
          path="dashboard"
          element={
            <RequireRole allow={can.viewDashboard}>
              <DashboardPage />
            </RequireRole>
          }
        />
        <Route
          path="users"
          element={
            <RequireRole allow={can.manageUsers}>
              <UsersPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
