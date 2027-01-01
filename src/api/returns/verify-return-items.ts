import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { type CollectAtFacilityItem } from "./collect-at-facility";
import { type ApiProductReturn } from "./get-product-returns";

export interface VerifyReturnItemsVars {
  /** Product return uid. */
  uid: string;
  /** Same check as a facility collection: the serial number read on each item, or `received`. */
  items: CollectAtFacilityItem[];
}

export interface VerifyReturnItemsResponse {
  success: boolean;
  /** The checked return (product_return:read + admin, same shape as GET by uid). */
  productReturn?: ApiProductReturn;
}

// Error codes in the rejected body ({ error }):
// - return_items_check_required (400): an item is missing from the request.
// - serial_number_mismatch (400): a serial number isn't the one recorded on the order.
// - item_not_received (400): an item without a serial number wasn't confirmed.
// - return_not_collected (409): the driver hasn't brought the return back yet.
// - return_items_already_verified (409): the items were already checked.
export type VerifyReturnItemsErrorCode =
  | 'return_items_check_required'
  | 'serial_number_mismatch'
  | 'item_not_received'
  | 'return_not_collected'
  | 'return_items_already_verified';

const ERROR_CODES: VerifyReturnItemsErrorCode[] = [
  'return_items_check_required',
  'serial_number_mismatch',
  'item_not_received',
  'return_not_collected',
  'return_items_already_verified',
];

export const getVerifyReturnItemsErrorCode = (error: unknown): VerifyReturnItemsErrorCode | null => {
  const code = (error as { error?: unknown } | null)?.error;
  return ERROR_CODES.includes(code as VerifyReturnItemsErrorCode) ? (code as VerifyReturnItemsErrorCode) : null;
};

// POST /product-returns/{uid}/verify-items (admin only). A driver brought the parcel back: the
// items are checked against the order before inspection starts. The return stays collected.
const verifyReturnItems = async ({ uid, items }: VerifyReturnItemsVars): Promise<VerifyReturnItemsResponse> => {
  const response = await axios.post<VerifyReturnItemsResponse>(`/product-returns/${uid}/verify-items`, { items });
  return response.data;
};

export const useVerifyReturnItems = (): UseMutationResult<VerifyReturnItemsResponse, unknown, VerifyReturnItemsVars> =>
  useMutation({
    mutationFn: verifyReturnItems,
  });

export default useVerifyReturnItems;
export { verifyReturnItems };
