import { lazy, Suspense, useEffect, useState } from "react";
import { Alert, Button, Grid, Group, Loader, Paper, Stack, Text, Title } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconPlus } from "@tabler/icons-react";
import { useSearchParams } from "react-router-dom";

import { can, useAuth } from "../auth/AuthContext";
import type { Location } from "../api/types";
import { useWarehouse } from "../hooks/useWarehouse";
import { PlanGrid } from "../components/PlanGrid";
import { Legend } from "../components/Legend";
import { LocationPanel } from "../components/LocationPanel";
import { LoadDialog } from "../components/LoadDialog";
import { UnloadDialog } from "../components/UnloadDialog";

// three.js is large; load it in its own chunk so sign-in and the plan view stay fast.
const Warehouse3D = lazy(() => import("../components/warehouse3d/Warehouse3D"));

export function MapPage() {
  const { user } = useAuth();
  const canOperate = can.operateStock(user?.role);
  const { data, error, isPending, dataUpdatedAt } = useWarehouse();
  // ?bay=C3 (from the Pallets page) preselects that bay.
  const [searchParams] = useSearchParams();
  const [selected, setSelected] = useState<string | null>(() => searchParams.get("bay")?.toUpperCase() ?? null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [loadTarget, setLoadTarget] = useState<string | null>(null);
  // Snapshot of the bay when Unload was pressed, so the dialog keeps showing the
  // pallet the user chose even if a poll changes the map underneath it.
  const [unloadTarget, setUnloadTarget] = useState<Location | null>(null);
  const isDesktop = useMediaQuery("(min-width: 62em)", true, { getInitialValueInEffect: false });
  const [show3d, setShow3d] = useState(isDesktop);
  useEffect(() => setShow3d(isDesktop), [isDesktop]);

  if (isPending) return <Loader size="sm" />;
  if (!data) return <Alert color="red">{error?.message ?? "Could not load the warehouse."}</Alert>;

  const selectedLocation = data.locations.find((l) => l.code === selected) ?? null;
  const openLoad = (code: string | null) => {
    setLoadTarget(code);
    setLoadOpen(true);
  };

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Text className="eyebrow">Site 01</Text>
          <Title order={1} size="h3">
            Floor map
          </Title>
        </div>
        <Group gap="lg" wrap="wrap">
          <Group gap="lg" className="mono">
            <Text size="sm">
              OCCUPIED <b data-testid="count-occupied">{data.counts.occupied}</b>
            </Text>
            <Text size="sm">
              FREE <b data-testid="count-free">{data.counts.free}</b>
            </Text>
            <Text size="xs" c="dimmed">
              updated {new Date(dataUpdatedAt).toLocaleTimeString()}
            </Text>
          </Group>
          {canOperate && (
            <Button leftSection={<IconPlus size={16} />} onClick={() => openLoad(null)} data-testid="open-load">
              Load pallet
            </Button>
          )}
        </Group>
      </Group>

      {error && (
        <Alert color="yellow" variant="light">
          Live updates paused: {error.message} Showing the last known state.
        </Alert>
      )}

      <Legend />

      <Grid gutter="md">
        {/* 3D view: shown by default on desktop, opt-in on phones (smaller screens, battery). */}
        {show3d && (
          <Grid.Col span={{ base: 12, md: 8 }} order={{ base: 2, md: 1 }}>
            <Suspense fallback={<Paper h={480} />}>
              <Warehouse3D
                locations={data.locations}
                shuttleAt={data.shuttle?.last_location ?? null}
                selected={selected}
                onSelect={setSelected}
              />
            </Suspense>
          </Grid.Col>
        )}
        <Grid.Col span={{ base: 12, md: show3d ? 4 : 12 }} order={{ base: 1, md: 2 }}>
          <Stack gap="md">
            <LocationPanel
              location={selectedLocation}
              canOperate={canOperate}
              onLoadHere={openLoad}
              onUnload={setUnloadTarget}
            />
            <Paper p="md">
              <Group justify="space-between" mb="sm">
                <Text className="eyebrow">Plan view</Text>
                <Button variant="subtle" size="compact-xs" onClick={() => setShow3d((v) => !v)} data-testid="toggle-3d">
                  {show3d ? "Hide 3D view" : "Show 3D view"}
                </Button>
              </Group>
              <PlanGrid locations={data.locations} selected={selected} onSelect={setSelected} />
            </Paper>
          </Stack>
        </Grid.Col>
      </Grid>

      {canOperate && (
        <>
          <LoadDialog
            opened={loadOpen}
            onClose={() => setLoadOpen(false)}
            locations={data.locations}
            initialLocation={loadTarget}
            onLoaded={setSelected}
          />
          <UnloadDialog location={unloadTarget} onClose={() => setUnloadTarget(null)} />
        </>
      )}
    </Stack>
  );
}
