import { Group, Text } from "@mantine/core";
import { bayColors } from "../theme";

const ITEMS = [
  { label: "Free bay", text: "FREE", swatch: { background: bayColors.free } },
  { label: "Occupied bay", text: "OCC", swatch: { background: bayColors.occupied } },
  {
    label: "Transfer point A1",
    text: "XFER",
    swatch: { background: `repeating-linear-gradient(45deg, ${bayColors.transfer} 0 3px, #1d2326 3px 6px)` },
  },
];

export function Legend() {
  return (
    <Group gap="lg" data-testid="map-legend" aria-label="Map legend">
      {ITEMS.map((item) => (
        <Group key={item.label} gap={8} wrap="nowrap">
          <span aria-hidden style={{ width: 14, height: 14, borderRadius: 2, display: "inline-block", ...item.swatch }} />
          <Text size="sm">
            {item.label}{" "}
            <Text span className="mono" size="xs" c="dimmed">
              {item.text}
            </Text>
          </Text>
        </Group>
      ))}
    </Group>
  );
}
