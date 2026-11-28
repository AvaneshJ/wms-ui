import { Paper, Stack, Text, Title } from "@mantine/core";

/** Scaffold-only page shell. Each page that uses it is replaced as its feature lands. */
export function Placeholder({ eyebrow, title, children }: { eyebrow: string; title: string; children: string }) {
  return (
    <Stack gap="md">
      <div>
        <Text className="eyebrow">{eyebrow}</Text>
        <Title order={1} size="h3">
          {title}
        </Title>
      </div>
      <Paper p="md">
        <Text size="sm" c="dimmed">
          {children}
        </Text>
      </Paper>
    </Stack>
  );
}
