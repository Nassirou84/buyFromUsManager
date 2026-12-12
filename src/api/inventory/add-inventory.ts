import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import type { InventoryEntry } from "./get-inventory";

export interface AddInventoryVars {
  productId: number;
  /** At least 1. */
  quantity: number;
  serialNumber?: string | null;
  canBeResold?: boolean;
  isAvailable?: boolean;
}

/** Rejection body when the serial number is already on an entry (409): update that entry instead. */
export interface SerialNumberTakenError {
  error: 'serial_number_exists';
  inventory: InventoryEntry;
}

export const isSerialNumberTakenError = (error: unknown): error is SerialNumberTakenError =>
  typeof error === 'object' && error !== null && (error as { error?: unknown }).error === 'serial_number_exists'
  && typeof (error as { inventory?: unknown }).inventory === 'object';

// POST /admin/inventory (admin only). Adds stock by hand; the backend records the admin. Returns the entry (201).
// Errors: serial_number_exists (409, with the existing entry), product_not_found (404),
// invalid_input / invalid_quantity / invalid_serial_number (400).
export const addInventory = async (vars: AddInventoryVars): Promise<InventoryEntry> => {
  const response = await axios.post<InventoryEntry>('/admin/inventory', vars);
  return response.data;
};

export const useAddInventory = (): UseMutationResult<InventoryEntry, unknown, AddInventoryVars> =>
  useMutation({
    mutationFn: addInventory,
  });

export default useAddInventory;
