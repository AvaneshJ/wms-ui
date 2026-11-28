import { Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";
import type { Location } from "../api/types";

function Row({ label, value, mono = true }: { label: string; value: string | number; mono?: boolean }) {
  return (
    <Group justify="space-between" gap="md" wrap="nowrap" align="baseline">
      <Text className="eyebrow">{label}</Text>
      <Text size="sm" className={mono ? "mono" : undefined} ta="right" style={{ overflowWrap: "anywhere" }}>
        {value}
      </Text>
    </Group>
  );
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

interface Props {
  location: Location | null;
  /** Load/unload controls are only rendered for roles the API allows to operate stock. */
  canOperate: boolean;
  onLoadHere: (code: string) => void;
  onUnload: (location: Location) => void;
}

export function LocationPanel({ location, canOperate, onLoadHere, onUnload }: Props) {
  if (!location) {
    return (
      <Paper p="md">
        <Text size="sm" c="dimmed">
          Select a bay on the map to see its details.
        </Text>
      </Paper>
    );
  }

  const { code, kind, pallet } = location;
  const isTransfer = kind === "TRANSFER";

  return (
    <Paper p="md" data-testid="location-panel" aria-live="polite">
      <Stack gap="sm">
        <Text className="eyebrow">Selected bay</Text>
        <Group gap="sm">
          <Text className="mono" fz={26} fw={600} data-testid="panel-code">
            {code}
          </Text>
          <Badge
            radius="xs"
            variant={isTransfer ? "filled" : "light"}
            color={isTransfer ? "safety" : pallet ? "red" : "green"}
            c={isTransfer ? "dark" : undefined}
            data-testid="panel-state"
          >
            {isTransfer ? "Transfer point" : pallet ? "Occupied" : "Free"}
          </Badge>
        </Group>

        {isTransfer && (
          <Text size="sm" c="dimmed">
            Pallets enter and leave here. Nothing is stored at A1.
          </Text>
        )}
        {!isTransfer && !pallet && (
          <>
            <Text size="sm" c="dimmed">
              Empty bay.
            </Text>
            {canOperate && (
              <Button onClick={() => onLoadHere(code)} data-testid="load-here">
                Load pallet here
              </Button>
            )}
          </>
        )}
        {pallet && (
          <Stack gap={6} data-testid="pallet-details">
            <Row label="Pallet" value={pallet.pallet_number} />
            <Row label="Barcode" value={pallet.barcode} />
            <Row label="Product" value={pallet.product_name} mono={false} />
            <Row label="Quantity" value={`${pallet.quantity} units`} />
            <Row label="Loaded" value={fmt(pallet.loaded_at)} />
            <Row label="Loaded by" value={pallet.loaded_by} />
          </Stack>
        )}
        {pallet && canOperate && (
          <Button color="red" onClick={() => onUnload(location)} data-testid="unload-button">
            Unload to A1
          </Button>
        )}
      </Stack>
    </Paper>
  );
}
