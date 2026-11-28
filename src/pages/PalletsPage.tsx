import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Drawer,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { IconMapPin, IconSearch } from "@tabler/icons-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { api } from "../api/client";
import type { Pallet, PalletDetail, PalletList } from "../api/types";

type StatusFilter = "STORED" | "DISPATCHED" | "ALL";
const LIMIT = 100;

const dateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

function StatusCell({ pallet }: { pallet: Pallet }) {
  return pallet.status === "STORED" ? (
    <Group gap={6} wrap="nowrap">
      <Badge radius="xs" variant="light" color="red">
        In bay
      </Badge>
      <Text className="mono" fw={600} size="sm">
        {pallet.location}
      </Text>
    </Group>
  ) : (
    <Badge radius="xs" variant="light" color="gray">
      Dispatched
    </Badge>
  );
}

function PalletDrawer({ palletId, onClose }: { palletId: number | null; onClose: () => void }) {
  const navigate = useNavigate();
  const detail = useQuery({
    queryKey: ["pallet", palletId],
    queryFn: () => api<PalletDetail>(`/api/pallets/${palletId}/`),
    enabled: palletId !== null,
  });
  const p = detail.data;

  return (
    <Drawer opened={palletId !== null} onClose={onClose} position="right" title="Pallet details" size="md">
      {detail.isPending && <Loader size="sm" />}
      {detail.error && <Alert color="red">{detail.error.message}</Alert>}
      {p && (
        <Stack gap="md" data-testid="pallet-drawer">
          <div>
            <Text className="mono" fz={24} fw={600}>
              {p.pallet_number}
            </Text>
            <StatusCell pallet={p} />
          </div>
          <Table fz="sm" withRowBorders={false} verticalSpacing={4}>
            <Table.Tbody>
              {[
                ["Barcode", p.barcode],
                ["Product", p.product_name],
                ["Quantity", `${p.quantity} units`],
                ["Loaded", `${dateTime(p.loaded_at)} by ${p.loaded_by}`],
                ["Unloaded", p.unloaded_at ? `${dateTime(p.unloaded_at)} by ${p.unloaded_by}` : "—"],
              ].map(([label, value]) => (
                <Table.Tr key={label}>
                  <Table.Td w={110}>
                    <Text className="eyebrow">{label}</Text>
                  </Table.Td>
                  <Table.Td className={label === "Product" ? undefined : "mono"}>{value}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>

          <div>
            <Text fw={600} mb="xs">
              Movement history
            </Text>
            <Table fz="sm" data-testid="pallet-movements">
              <Table.Tbody>
                {p.movements.map((m, i) => (
                  <Table.Tr key={i}>
                    <Table.Td>{dateTime(m.created_at)}</Table.Td>
                    <Table.Td className="mono">{m.type === "LOAD" ? `A1 → ${m.location}` : `${m.location} → A1`}</Table.Td>
                    <Table.Td className="mono">{m.performed_by}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </div>

          {p.status === "STORED" && p.location && (
            <Button leftSection={<IconMapPin size={16} />} variant="default" onClick={() => navigate(`/?bay=${p.location}`)}>
              Show {p.location} on the map
            </Button>
          )}
        </Stack>
      )}
    </Drawer>
  );
}

export function PalletsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("STORED");
  const [debounced] = useDebouncedValue(search.trim(), 250);
  const [openId, setOpenId] = useState<number | null>(null);

  const params = new URLSearchParams({ limit: String(LIMIT) });
  if (status !== "ALL") params.set("status", status);
  if (debounced) params.set("q", debounced);

  const pallets = useQuery({
    queryKey: ["pallets", status, debounced],
    queryFn: () => api<PalletList>(`/api/pallets/?${params}`),
    placeholderData: keepPreviousData,
    refetchInterval: 10_000,
  });

  return (
    <Stack gap="md">
      <div>
        <Text className="eyebrow">Inventory</Text>
        <Title order={1} size="h3">
          Pallets
        </Title>
      </div>

      <Group gap="sm" wrap="wrap" align="flex-end">
        <TextInput
          label="Search"
          placeholder="Pallet number, barcode, product or bay"
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          style={{ flex: "1 1 260px" }}
          data-testid="pallet-search"
        />
        <SegmentedControl
          value={status}
          onChange={(v) => setStatus(v as StatusFilter)}
          data={[
            { value: "STORED", label: "In stock" },
            { value: "DISPATCHED", label: "Dispatched" },
            { value: "ALL", label: "All" },
          ]}
          aria-label="Pallet status"
        />
      </Group>

      <Paper p="md">
        {pallets.isPending ? (
          <Loader size="sm" />
        ) : pallets.error ? (
          <Alert color="red">{pallets.error.message}</Alert>
        ) : (
          <>
            <Text size="sm" c="dimmed" mb="sm" data-testid="pallet-count">
              {pallets.data.count === 0
                ? "No pallets match."
                : pallets.data.count > LIMIT
                  ? `Showing ${LIMIT} of ${pallets.data.count} pallets. Narrow the search to see the rest.`
                  : `${pallets.data.count} pallet${pallets.data.count === 1 ? "" : "s"}`}
            </Text>
            {pallets.data.count > 0 && (
              <Table.ScrollContainer minWidth={760}>
                <Table highlightOnHover verticalSpacing="xs" fz="sm" data-testid="pallets-table">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Pallet</Table.Th>
                      <Table.Th>Where</Table.Th>
                      <Table.Th>Product</Table.Th>
                      <Table.Th ta="right">Qty</Table.Th>
                      <Table.Th>Barcode</Table.Th>
                      <Table.Th>Loaded</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {pallets.data.results.map((p) => (
                      <Table.Tr
                        key={p.id}
                        onClick={() => setOpenId(p.id)}
                        style={{ cursor: "pointer" }}
                        data-testid={`pallet-row-${p.pallet_number}`}
                      >
                        <Table.Td className="mono" fw={600}>
                          {/* A real button so the row can be opened with the keyboard. */}
                          <Button variant="transparent" p={0} h="auto" fw={600} className="mono" onClick={() => setOpenId(p.id)}>
                            {p.pallet_number}
                          </Button>
                        </Table.Td>
                        <Table.Td>
                          <StatusCell pallet={p} />
                        </Table.Td>
                        <Table.Td>{p.product_name}</Table.Td>
                        <Table.Td ta="right" className="mono">
                          {p.quantity}
                        </Table.Td>
                        <Table.Td className="mono">{p.barcode}</Table.Td>
                        <Table.Td>{dateTime(p.loaded_at)}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            )}
          </>
        )}
      </Paper>

      <PalletDrawer palletId={openId} onClose={() => setOpenId(null)} />
    </Stack>
  );
}
