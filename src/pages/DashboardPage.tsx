import { Alert, Badge, Grid, Group, Loader, Paper, Progress, SimpleGrid, Stack, Table, Text, Title } from "@mantine/core";
import { BarChart } from "@mantine/charts";
import { useQuery } from "@tanstack/react-query";

import { api } from "../api/client";
import type { DashboardSummary, MovementEntry, OccupancyHistory } from "../api/types";
import { bayColors } from "../theme";

const REFRESH_MS = 10_000;

const dayLabel = (iso: string, isToday: boolean) =>
  isToday ? "Today" : new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
const dateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function Figure({ label, value, detail, testId }: { label: string; value: string | number; detail?: string; testId: string }) {
  return (
    <div>
      <Text className="eyebrow">{label}</Text>
      <Text className="mono" fz={26} fw={600} lh={1.2} data-testid={testId}>
        {value}
      </Text>
      {detail && (
        <Text size="xs" c="dimmed">
          {detail}
        </Text>
      )}
    </div>
  );
}

export function DashboardPage() {
  const summary = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: () => api<DashboardSummary>("/api/dashboard/summary/"),
    refetchInterval: REFRESH_MS,
  });
  const history = useQuery({
    queryKey: ["dashboard", "history"],
    queryFn: () => api<OccupancyHistory>("/api/dashboard/occupancy-history/?days=7"),
    refetchInterval: REFRESH_MS,
  });
  const movements = useQuery({
    queryKey: ["dashboard", "movements"],
    queryFn: () => api<MovementEntry[]>("/api/movements/?limit=20"),
    refetchInterval: REFRESH_MS,
  });

  if (summary.isPending || history.isPending) return <Loader size="sm" />;
  if (!summary.data || !history.data) {
    return <Alert color="red">{(summary.error ?? history.error)?.message ?? "Could not load the dashboard."}</Alert>;
  }

  const s = summary.data;
  const chartData = history.data.days.map((d) => ({
    day: dayLabel(d.date, d.is_today),
    Occupied: d.occupied,
    Free: d.free,
  }));

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Text className="eyebrow">Audit · read only</Text>
          <Title order={1} size="h3">
            Dashboard
          </Title>
        </div>
        <Text size="xs" c="dimmed" className="mono">
          as of {dateTime(s.generated_at)}
        </Text>
      </Group>

      <Paper p="md">
        <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }} spacing="lg">
          <Figure label="Occupied" value={s.counts.occupied} detail={`of ${s.counts.capacity} bays`} testId="stat-occupied" />
          <Figure label="Free" value={s.counts.free} detail="storage bays" testId="stat-free" />
          <Figure label="Utilisation" value={`${s.counts.utilisation_percent}%`} testId="stat-utilisation" />
          <Figure label="Units in stock" value={s.units_in_stock.toLocaleString()} testId="stat-units" />
          <Figure label="Products" value={s.distinct_products} detail="distinct items" testId="stat-products" />
          <Figure
            label="Today"
            value={`${s.movements_today.loads} / ${s.movements_today.unloads}`}
            detail="loads / unloads"
            testId="stat-today"
          />
        </SimpleGrid>
      </Paper>

      <Grid gutter="md">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Paper p="md" h="100%">
            <Stack gap="sm">
              <Group justify="space-between" wrap="wrap">
                <Text fw={600}>Occupancy, last 7 days</Text>
                <Text size="xs" c="dimmed">
                  Times in {history.data.time_zone}
                </Text>
              </Group>
              <BarChart
                h={240}
                data={chartData}
                dataKey="day"
                type="stacked"
                series={[
                  { name: "Occupied", color: bayColors.occupied },
                  { name: "Free", color: bayColors.free },
                ]}
                yAxisProps={{ domain: [0, 24], ticks: [0, 6, 12, 18, 24] }}
                withLegend
                legendProps={{ verticalAlign: "bottom" }}
                aria-hidden
              />
              <Text size="xs" c="dimmed" maw="70ch">
                Each bar is the warehouse at the <b>end of that day</b>: pallets loaded by then and not yet unloaded.
                Today&apos;s bar is the current state, so it matches the floor map. Free = 24 − occupied. Earlier days
                come from the load and unload history, including the seeded sample week.
              </Text>
              {/* The same figures as a table: readable without the chart and by screen readers. */}
              <Table.ScrollContainer minWidth={420}>
                <Table striped withTableBorder fz="xs" data-testid="history-table">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Day</Table.Th>
                      <Table.Th ta="right">Occupied</Table.Th>
                      <Table.Th ta="right">Free</Table.Th>
                      <Table.Th ta="right">Loads</Table.Th>
                      <Table.Th ta="right">Unloads</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody className="mono">
                    {history.data.days.map((d) => (
                      <Table.Tr key={d.date} data-today={d.is_today || undefined}>
                        <Table.Td>
                          {d.date}
                          {d.is_today && " (today, now)"}
                        </Table.Td>
                        <Table.Td ta="right">{d.occupied}</Table.Td>
                        <Table.Td ta="right">{d.free}</Table.Td>
                        <Table.Td ta="right">{d.loads}</Table.Td>
                        <Table.Td ta="right">{d.unloads}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Stack>
          </Paper>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Paper p="md" h="100%">
            <Stack gap="sm">
              <Text fw={600}>Occupancy by column</Text>
              {s.by_column.map((c) => (
                <div key={c.column}>
                  <Group justify="space-between" mb={4}>
                    <Text className="mono" size="sm">
                      Column {c.column}
                    </Text>
                    <Text className="mono" size="sm">
                      {c.occupied}/{c.capacity}
                    </Text>
                  </Group>
                  <Progress
                    value={(c.occupied / c.capacity) * 100}
                    color={bayColors.occupied}
                    aria-label={`Column ${c.column}: ${c.occupied} of ${c.capacity} bays occupied`}
                  />
                </div>
              ))}
              <Text size="xs" c="dimmed">
                Column A has 4 storage bays because A1 is the transfer point.
              </Text>
            </Stack>
          </Paper>
        </Grid.Col>
      </Grid>

      <Grid gutter="md">
        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Paper p="md">
            <Text fw={600} mb="sm">
              Longest in storage
            </Text>
            <Table.ScrollContainer minWidth={420}>
              <Table fz="sm" data-testid="oldest-table">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Bay</Table.Th>
                    <Table.Th>Pallet</Table.Th>
                    <Table.Th>Product</Table.Th>
                    <Table.Th ta="right">Days</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {s.oldest_pallets.map((p) => (
                    <Table.Tr key={p.pallet_number}>
                      <Table.Td className="mono">{p.location}</Table.Td>
                      <Table.Td className="mono">{p.pallet_number}</Table.Td>
                      <Table.Td>{p.product_name}</Table.Td>
                      <Table.Td ta="right" className="mono" title={dateTime(p.loaded_at)}>
                        {p.days_in_storage}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Paper p="md">
            <Text fw={600} mb="sm">
              Stock by product
            </Text>
            <Table.ScrollContainer minWidth={360}>
              <Table fz="sm" data-testid="products-table">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Product</Table.Th>
                    <Table.Th ta="right">Pallets</Table.Th>
                    <Table.Th ta="right">Units</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {s.products.map((p) => (
                    <Table.Tr key={p.product_name}>
                      <Table.Td>{p.product_name}</Table.Td>
                      <Table.Td ta="right" className="mono">
                        {p.pallets}
                      </Table.Td>
                      <Table.Td ta="right" className="mono">
                        {p.units.toLocaleString()}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        </Grid.Col>
      </Grid>

      <Paper p="md">
        <Text fw={600} mb="sm">
          Recent movements
        </Text>
        {movements.data ? (
          <Table.ScrollContainer minWidth={640}>
            <Table fz="sm" data-testid="movements-table">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Time</Table.Th>
                  <Table.Th>Operation</Table.Th>
                  <Table.Th>Pallet</Table.Th>
                  <Table.Th>Product</Table.Th>
                  <Table.Th>Route</Table.Th>
                  <Table.Th>By</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {movements.data.map((m) => (
                  <Table.Tr key={m.id}>
                    <Table.Td>{dateTime(m.created_at)}</Table.Td>
                    <Table.Td>
                      <Badge radius="xs" variant="light" color={m.type === "LOAD" ? "concrete" : "safety"}>
                        {m.type === "LOAD" ? "Load" : "Unload"}
                      </Badge>
                    </Table.Td>
                    <Table.Td className="mono">{m.pallet_number}</Table.Td>
                    <Table.Td>
                      {m.quantity} × {m.product_name}
                    </Table.Td>
                    <Table.Td className="mono">{m.type === "LOAD" ? `A1 → ${m.location}` : `${m.location} → A1`}</Table.Td>
                    <Table.Td className="mono">{m.performed_by}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        ) : (
          <Loader size="xs" />
        )}
      </Paper>
    </Stack>
  );
}
