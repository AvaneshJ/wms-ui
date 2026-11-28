import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, post } from "../api/client";
import type { Pallet, WarehouseState } from "../api/types";
import { warehouseKey } from "./useWarehouse";

export interface LoadInput {
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
}

interface OperationResult {
  pallet: Pallet;
  warehouse: WarehouseState;
}

/**
 * Both operations return the new floor state, which replaces the cached map
 * immediately so the user's own change appears without waiting for the poll.
 * A 409 means the floor changed under the user, so the map is refetched.
 */
function useOperation<TInput>(path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TInput) => post<OperationResult>(path, input),
    onSuccess: (result) => queryClient.setQueryData(warehouseKey, result.warehouse),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        queryClient.invalidateQueries({ queryKey: warehouseKey });
      }
    },
  });
}

export const useLoadPallet = () => useOperation<LoadInput>("/api/operations/load/");
export const useUnloadPallet = () => useOperation<{ location: string; pallet_id?: number }>("/api/operations/unload/");
