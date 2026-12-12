import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import type { InventoryEntry } from "./get-inventory";

export interface UpdateInventoryVars {
  id: number;
  /** 0 or more. Omit to keep the current quantity. */
  quantity?: number;
  isAvailable?: boolean;
  canBeResold?: boolean;
}

// PATCH /admin/inventory/{id} (admin only). Works on entries from any source. Returns the entry.
// Errors: inventory_not_found (404), invalid_input / invalid_quantity (400).
export const updateInventory = async ({ id, ...changes }: UpdateInventoryVars): Promise<InventoryEntry> => {
  const response = await axios.patch<InventoryEntry>(`/admin/inventory/${id}`, changes);
  return response.data;
};

export const useUpdateInventory = (): UseMutationResult<InventoryEntry, unknown, UpdateInventoryVars> =>
  useMutation({
    mutationFn: updateInventory,
  });

export default useUpdateInventory;
