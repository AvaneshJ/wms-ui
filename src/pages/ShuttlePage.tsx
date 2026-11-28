import { Alert, Badge, Group, Loader, Paper, Progress, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Shuttle } from "../api/types";

const STATUS_COLOR: Record<Shuttle["status"], string> = {
  IDLE: "green",
  BUSY: "blue",
  CHARGING: "safety",
  FAULT: "red",
  OFFLINE: "gray",
};

export function ShuttlePage() {
  const { data, error, isPending } = useQuery({
    queryKey: ["shuttle"],
    queryFn: () => api<Shuttle>("/api/shuttle/"),
    refetchInterval: 5000,
  });

  if (isPending) return <Loader size="sm" />;
  if (!data) return <Alert color="red">{error?.message}</Alert>;

  return (
    <Stack gap="md" maw={640}>
      <div>
        <Text className="eyebrow">Equipment</Text>
        <Title order={1} size="h3">
          Shuttle
        </Title>
      </div>
      <Paper p="lg" data-testid="shuttle-card">
        <Stack gap="lg">
          <Group justify="space-between">
            <Text className="mono" fz={28} fw={600} data-testid="shuttle-code">
              {data.code}
            </Text>
            <Badge radius="xs" size="lg" color={STATUS_COLOR[data.status]} data-testid="shuttle-status">
              {data.status}
            </Badge>
          </Group>
          <div>
            <Group justify="space-between" mb={6}>
              <Text className="eyebrow">Battery</Text>
              <Text className="mono" fw={600} data-testid="shuttle-battery">
                {data.battery_percent}%
              </Text>
            </Group>
            <Progress
              value={data.battery_percent}
              color={data.battery_percent < 20 ? "red" : "concrete"}
              aria-label={`Battery ${data.battery_percent} percent`}
            />
          </div>
          <SimpleGrid cols={2}>
            <div>
              <Text className="eyebrow">Last position</Text>
              <Text className="mono">{data.last_location ?? "Unknown"}</Text>
            </div>
            <div>
              <Text className="eyebrow">Last update</Text>
              <Text size="sm">{new Date(data.updated_at).toLocaleString()}</Text>
            </div>
          </SimpleGrid>
        </Stack>
      </Paper>
    </Stack>
  );
}
