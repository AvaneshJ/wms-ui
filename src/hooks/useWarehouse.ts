import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { WarehouseState } from "../api/types";

/** Poll interval for the floor state. The brief requires other sessions' changes within 5 s. */
export const WAREHOUSE_POLL_MS = 3000;
export const warehouseKey = ["warehouse"] as const;

export function useWarehouse() {
  return useQuery({
    queryKey: warehouseKey,
    queryFn: () => api<WarehouseState>("/api/warehouse/"),
    refetchInterval: WAREHOUSE_POLL_MS,
    // Stop polling while the tab is hidden; refetch on focus instead.
    refetchIntervalInBackground: false,
  });
}
