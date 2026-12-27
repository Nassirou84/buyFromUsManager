import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { type ApiProductReturn } from "./get-product-returns";

// One returned item checked at the facility: the serial number read on it, or, for an
// item whose order line has no serial number, the confirmation it was received.
export type CollectAtFacilityItem =
  | { id: number; serialNumber: string }
  | { id: number; received: true };

export interface CollectAtFacilityVars {
  /** Product return uid. */
  uid: string;
  items: CollectAtFacilityItem[];
}

export interface CollectAtFacilityResponse {
  success: boolean;
  /** The collected return (product_return:read + admin, same shape as GET by uid). */
  productReturn?: ApiProductReturn;
}

// Error codes in the rejected body ({ error }):
// - return_items_check_required (400): an item is missing from the request.
// - serial_number_mismatch (400): a serial number isn't the one recorded on the order.
// - item_not_received (400): an item without a serial number wasn't confirmed.
// - return_cannot_be_marked_collected (409): the return isn't waiting to be collected.
// A driver pickup still open for the return is cancelled by the backend when this succeeds.
export type CollectAtFacilityErrorCode =
  | 'return_items_check_required'
  | 'serial_number_mismatch'
  | 'item_not_received'
  | 'return_cannot_be_marked_collected';

const ERROR_CODES: CollectAtFacilityErrorCode[] = [
  'return_items_check_required',
  'serial_number_mismatch',
  'item_not_received',
  'return_cannot_be_marked_collected',
];

export const getCollectAtFacilityErrorCode = (error: unknown): CollectAtFacilityErrorCode | null => {
  const code = (error as { error?: unknown } | null)?.error;
  return ERROR_CODES.includes(code as CollectAtFacilityErrorCode) ? (code as CollectAtFacilityErrorCode) : null;
};

// POST /product-returns/{uid}/collect-at-facility (admin only). The customer brought the parcel
// in: the backend checks every item again and marks the return collected only if all match.
const collectAtFacility = async ({ uid, items }: CollectAtFacilityVars): Promise<CollectAtFacilityResponse> => {
  const response = await axios.post<CollectAtFacilityResponse>(`/product-returns/${uid}/collect-at-facility`, { items });
  return response.data;
};

export const useCollectAtFacility = (): UseMutationResult<CollectAtFacilityResponse, unknown, CollectAtFacilityVars> =>
  useMutation({
    mutationFn: collectAtFacility,
  });

export default useCollectAtFacility;
export { collectAtFacility };
