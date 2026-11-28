import { AppShell, Burger, Group, NavLink, Text, Button, Stack } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconBuildingWarehouse, IconChartBar, IconForklift, IconPackages, IconUsers, IconLogout } from "@tabler/icons-react";
import { NavLink as RouterNavLink, Outlet, useLocation } from "react-router-dom";

import { can, useAuth } from "../auth/AuthContext";
import type { Role } from "../api/types";

const NAV: { to: string; label: string; icon: typeof IconPackages; allow: (role?: Role) => boolean }[] = [
  { to: "/", label: "Floor map", icon: IconBuildingWarehouse, allow: () => true },
  { to: "/pallets", label: "Pallets", icon: IconPackages, allow: () => true },
  { to: "/shuttle", label: "Shuttle", icon: IconForklift, allow: () => true },
  { to: "/dashboard", label: "Dashboard", icon: IconChartBar, allow: can.viewDashboard },
  { to: "/users", label: "Users", icon: IconUsers, allow: can.manageUsers },
];

const ROLE_LABEL: Record<Role, string> = { ADMIN: "Admin", AUDITOR: "Auditor", TECHNICIAN: "Technician" };

export function AppLayout() {
  const { user, logout } = useAuth();
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();

  return (
    <AppShell
      header={{ height: 52 }}
      navbar={{ width: 220, breakpoint: "sm", collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Toggle navigation" />
            <Text fw={600}>Warehouse</Text>
            <Text className="mono" size="xs" c="dimmed" visibleFrom="xs">
              SITE 01 · 5×5
            </Text>
          </Group>
          <Group gap="xs" wrap="nowrap">
            <Text size="sm" className="mono" data-testid="current-user">
              {user?.username}
            </Text>
            <Text size="xs" c="dimmed" data-testid="current-role">
              {user && ROLE_LABEL[user.role]}
            </Text>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        <Stack justify="space-between" h="100%">
          <nav aria-label="Main">
            {NAV.filter((item) => item.allow(user?.role)).map((item) => (
              <NavLink
                key={item.to}
                component={RouterNavLink}
                to={item.to}
                label={item.label}
                leftSection={<item.icon size={18} stroke={1.6} />}
                active={item.to === "/" ? pathname === "/" : pathname.startsWith(item.to)}
                onClick={close}
              />
            ))}
          </nav>
          <Button variant="subtle" color="gray" justify="start" leftSection={<IconLogout size={18} />} onClick={logout}>
            Sign out
          </Button>
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
