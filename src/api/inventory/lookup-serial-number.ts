import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import type { InventoryEntry, InventoryProduct } from "./get-inventory";

/**
 * What a scanned serial number matches:
 * - "inventory": already in stock, `inventory` is the entry whose quantity can be updated;
 * - "order_item": a unit sold in order `orderUid`, the product is known but not in stock;
 * - null: nothing, the admin picks the product.
 */
export interface SerialNumberLookup {
  serialNumber: string;
  match: 'inventory' | 'order_item' | null;
  product: InventoryProduct | null;
  inventory: InventoryEntry | null;
  orderUid: string | null;
}

// GET /admin/inventory/lookup?serialNumber=… (admin only).
// Errors: missing_serial_number / invalid_serial_number (400).
export const lookupSerialNumber = async (serialNumber: string): Promise<SerialNumberLookup> => {
  const response = await axios.get<SerialNumberLookup>('/admin/inventory/lookup', { params: { serialNumber } });
  return response.data;
};

// A mutation rather than a query: it runs once per scan, when the admin asks for it.
export const useLookupSerialNumber = (): UseMutationResult<SerialNumberLookup, unknown, string> =>
  useMutation({
    mutationFn: lookupSerialNumber,
  });

export default useLookupSerialNumber;
