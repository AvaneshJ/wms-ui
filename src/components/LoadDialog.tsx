import { useEffect, useState } from "react";
import { Alert, Button, Group, Modal, NumberInput, Select, Stack, Text, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";

import { ApiError } from "../api/client";
import type { Location } from "../api/types";
import { useLoadPallet } from "../hooks/useOperations";

// Mirrors the API's rules in warehouse/serializers.py so most mistakes are caught before submitting.
const PALLET_NUMBER_RE = /^[A-Z0-9-]{3,20}$/;
const BARCODE_RE = /^\d{8,14}$/;

interface Props {
  opened: boolean;
  onClose: () => void;
  locations: Location[];
  /** Bay to preselect, when the dialog was opened from a free bay. */
  initialLocation: string | null;
  onLoaded: (code: string) => void;
}

export function LoadDialog({ opened, onClose, locations, initialLocation, onLoaded }: Props) {
  const load = useLoadPallet();
  const [error, setError] = useState<string | null>(null);

  const freeBays = locations.filter((l) => l.kind === "STORAGE" && !l.pallet).map((l) => l.code).sort();

  const form = useForm({
    initialValues: { pallet_number: "", barcode: "", product_name: "", quantity: 1 as number | string, location: "" },
    transformValues: (v) => ({
      pallet_number: v.pallet_number.trim().toUpperCase(),
      barcode: v.barcode.trim(),
      product_name: v.product_name.trim(),
      quantity: Number(v.quantity),
      location: v.location,
    }),
    validate: {
      pallet_number: (v) =>
        PALLET_NUMBER_RE.test(v.trim().toUpperCase()) ? null : "Use 3-20 letters, digits or hyphens, e.g. PAL-1042",
      barcode: (v) => (BARCODE_RE.test(v.trim()) ? null : "Barcode must be 8-14 digits"),
      product_name: (v) => (v.trim() ? (v.trim().length <= 100 ? null : "Keep it under 100 characters") : "Enter the item or product name"),
      quantity: (v) => {
        const n = Number(v);
        return Number.isInteger(n) && n >= 1 && n <= 9999 ? null : "Quantity must be a whole number from 1 to 9999";
      },
      location: (v) => (v ? null : "Choose a free storage bay"),
    },
  });

  useEffect(() => {
    if (opened) {
      form.reset();
      form.setFieldValue("location", initialLocation && freeBays.includes(initialLocation) ? initialLocation : "");
      setError(null);
      load.reset();
    }
    // Only when the dialog opens; not on every poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const submit = form.onSubmit(async (values) => {
    setError(null);
    try {
      const result = await load.mutateAsync(values);
      notifications.show({
        color: "green",
        title: "Pallet loaded",
        message: `${result.pallet.pallet_number} moved from A1 to ${values.location}.`,
      });
      onLoaded(values.location);
      onClose();
    } catch (e) {
      if (e instanceof ApiError) {
        const fieldErrors = Object.fromEntries(
          Object.entries(e.fields).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : v]),
        );
        if (Object.keys(fieldErrors).length) form.setErrors(fieldErrors);
        setError(e.message);
      } else {
        setError("Loading failed. Try again.");
      }
    }
  });

  return (
    <Modal opened={opened} onClose={onClose} title="Load pallet" centered size="md">
      <form onSubmit={submit} noValidate data-testid="load-form">
        <Stack gap="sm">
          <Text size="sm" c="dimmed">
            The pallet is built at transfer point A1, then the shuttle moves it to the bay you choose.
          </Text>
          {error && (
            <Alert color="red" variant="light" role="alert" data-testid="load-error">
              {error}
            </Alert>
          )}
          <Group grow align="flex-start">
            <TextInput label="Pallet number" placeholder="PAL-1042" withAsterisk {...form.getInputProps("pallet_number")} />
            <TextInput
              label="Barcode"
              placeholder="5012345678900"
              inputMode="numeric"
              withAsterisk
              {...form.getInputProps("barcode")}
            />
          </Group>
          <TextInput label="Item / product" placeholder="Copper cable 2.5mm" withAsterisk {...form.getInputProps("product_name")} />
          <Group grow align="flex-start">
            {/* clampBehavior none: an out-of-range quantity shows an error instead of being silently changed. */}
            <NumberInput
              label="Quantity"
              min={1}
              max={9999}
              clampBehavior="none"
              allowDecimal={false}
              allowNegative={false}
              withAsterisk
              {...form.getInputProps("quantity")}
            />
            <Select
              label="Destination bay"
              placeholder={freeBays.length ? "Choose a bay" : "No free bays"}
              data={freeBays}
              searchable
              withAsterisk
              nothingFoundMessage="No free bay with that code"
              {...form.getInputProps("location")}
            />
          </Group>
          {freeBays.length === 0 && (
            <Alert color="yellow" variant="light">
              Every storage bay is occupied. Unload a pallet first.
            </Alert>
          )}
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={load.isPending} disabled={freeBays.length === 0}>
              Load to bay
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
