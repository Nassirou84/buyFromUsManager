import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";

export interface SendBackReturnItemVars {
  /** ProductReturnItem.id (the returned line, not the order item). */
  itemId: number;
  /** Driver (user) id who brings the item back to the customer. */
  driverId: number;
  /** Date the driver is scheduled to bring the item back, as YYYY-MM-DD. */
  redeliveryDate: string;
}

export interface SendBackReturnItemResponse {
  success: boolean;
}

// Error codes in the rejected body ({ error }):
// - item_not_collected (409): the return hasn't been collected yet.
// - item_not_rejected (409): only a rejected item can be sent back.
// - item_already_sent_back (409): a driver is already assigned to bring it back.
// - driver_not_found (404) / user_is_not_driver (400): the picked driver is invalid.
// - redelivery_date_is_required / invalid_redelivery_date (400): no usable date was sent.
export type SendBackReturnItemErrorCode =
  | 'item_not_collected'
  | 'item_not_rejected'
  | 'item_already_sent_back'
  | 'driver_not_found'
  | 'user_is_not_driver'
  | 'redelivery_date_is_required'
  | 'invalid_redelivery_date';

const ERROR_CODES: SendBackReturnItemErrorCode[] = [
  'item_not_collected',
  'item_not_rejected',
  'item_already_sent_back',
  'driver_not_found',
  'user_is_not_driver',
  'redelivery_date_is_required',
  'invalid_redelivery_date',
];

export const getSendBackErrorCode = (error: unknown): SendBackReturnItemErrorCode | null => {
  const code = (error as { error?: unknown } | null)?.error;
  return ERROR_CODES.includes(code as SendBackReturnItemErrorCode) ? (code as SendBackReturnItemErrorCode) : null;
};

// POST /product-returns/item/{itemId}/send-back { driver_id, redelivery_date } (admin only). Creates a
// "redelivery_return_item" assignment (with a delivery PIN) so the driver brings the
// rejected item back to the customer. The item's `redelivery` shows up on the return.
const sendBackReturnItem = async ({ itemId, driverId, redeliveryDate }: SendBackReturnItemVars): Promise<SendBackReturnItemResponse> => {
  const response = await axios.post<SendBackReturnItemResponse>(`/product-returns/item/${itemId}/send-back`, {
    driver_id: driverId,
    redelivery_date: redeliveryDate,
  });
  return response.data;
};

export const useSendBackReturnItem = (): UseMutationResult<
  SendBackReturnItemResponse,
  unknown,
  SendBackReturnItemVars
> =>
  useMutation({
    mutationFn: sendBackReturnItem,
  });

export default useSendBackReturnItem;
export { sendBackReturnItem };
