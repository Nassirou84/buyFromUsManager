import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";

export type AdminReturnResolution = 'credit' | 'refund';

export interface CreateAdminReturnVars {
  /** Order uid. */
  orderUid: string;
  email: string;
  resolution: AdminReturnResolution;
  message?: string;
  items: { itemId: number; quantity: number; reason: string }[];
}

export interface CreateAdminReturnResponse {
  success: boolean;
  returnUid: string;
  status: string;
  email: string;
  refundType: AdminReturnResolution;
  additionalDetails: string | null;
  items: { title: string; quantity: number; reason: string }[];
  /** Name of the admin recorded on the return. */
  createdBy: string;
}

// The same error codes as the storefront return form (ProductReturnService::initiateReturn).
export type CreateAdminReturnErrorCode =
  | 'order_not_found'
  | 'only_delivered_orders_allowed'
  | 'order_not_delivered'
  | 'return_window_expired'
  | 'email_is_required'
  | 'email_mismatch'
  | 'invalid_resolution'
  | 'return_items_are_required'
  | 'invalid_return_quantity'
  | 'return_reason_is_required'
  | 'return_quantity_exceeds_available'
  | 'store_credit_not_available_for_guest_order';

const ERROR_CODES: CreateAdminReturnErrorCode[] = [
  'order_not_found',
  'only_delivered_orders_allowed',
  'order_not_delivered',
  'return_window_expired',
  'email_is_required',
  'email_mismatch',
  'invalid_resolution',
  'return_items_are_required',
  'invalid_return_quantity',
  'return_reason_is_required',
  'return_quantity_exceeds_available',
  'store_credit_not_available_for_guest_order',
];

export const getCreateAdminReturnErrorCode = (error: unknown): CreateAdminReturnErrorCode | null => {
  const code = (error as { error?: unknown } | null)?.error;
  return ERROR_CODES.includes(code as CreateAdminReturnErrorCode) ? (code as CreateAdminReturnErrorCode) : null;
};

// POST /admin/orders/{uid}/returns (AdminOrderReturnController): opens a return on the customer's
// behalf with the storefront's rules; the customer gets the usual email and the admin is recorded.
const createAdminReturn = async ({ orderUid, ...body }: CreateAdminReturnVars): Promise<CreateAdminReturnResponse> => {
  const response = await axios.post<CreateAdminReturnResponse>(`/admin/orders/${encodeURIComponent(orderUid)}/returns`, body);
  return response.data;
};

export const useCreateAdminReturn = (): UseMutationResult<CreateAdminReturnResponse, unknown, CreateAdminReturnVars> =>
  useMutation({
    mutationFn: createAdminReturn,
  });

export default useCreateAdminReturn;
export { createAdminReturn };
