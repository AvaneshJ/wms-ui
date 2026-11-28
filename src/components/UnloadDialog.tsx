import { useEffect } from "react";
import { Alert, Button, Group, Modal, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";

import type { Location } from "../api/types";
import { useUnloadPallet } from "../hooks/useOperations";

interface Props {
  location: Location | null;
  onClose: () => void;
}

/** Confirmation step: unloading takes the pallet out of stock, which the user cannot undo. */
export function UnloadDialog({ location, onClose }: Props) {
  const unload = useUnloadPallet();
  const pallet = location?.pallet;

  useEffect(() => {
    if (location) unload.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location?.code]);

  const confirm = async () => {
    if (!location || !pallet) return;
    try {
      // pallet_id makes the API refuse if the bay now holds a different pallet.
      await unload.mutateAsync({ location: location.code, pallet_id: pallet.id });
      notifications.show({
        color: "green",
        title: "Pallet unloaded",
        message: `${pallet.pallet_number} returned from ${location.code} to A1 and left stock.`,
      });
      onClose();
    } catch {
      /* the error is shown in the dialog */
    }
  };

  return (
    <Modal opened={!!location} onClose={onClose} title="Unload pallet" centered size="sm">
      {location && pallet && (
        <Stack gap="sm" data-testid="unload-dialog">
          <Text size="sm">
            The shuttle returns <b className="mono">{pallet.pallet_number}</b> ({pallet.quantity} × {pallet.product_name}) from{" "}
            <b className="mono">{location.code}</b> to A1. It then leaves warehouse stock and the bay becomes free.
          </Text>
          {unload.error && (
            <Alert color="red" variant="light" role="alert" data-testid="unload-error">
              {unload.error.message}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button color="red" onClick={confirm} loading={unload.isPending} disabled={!!unload.error}>
              Unload to A1
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
