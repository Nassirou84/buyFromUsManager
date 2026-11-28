import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { type ApiRefundStatus } from "@/api/returns/get-product-returns";

export interface RetryRefundVars {
  /** Refund.id of the failed attempt. */
  refundId: number;
}

export interface RetryRefundResponse {
  success: boolean;
  /** The new attempt (AdminRefundController::describe()). */
  refund: {
    id: number;
    reference: string;
    status: ApiRefundStatus;
    gatewayStatus: string | null;
    amount: number;
    currency: string;
    failureReason: string | null;
    createdAt: string;
  };
}

// Error codes in the rejected body ({ error }):
// - 409, nothing was sent: refund_not_failed, refund_retry_not_supported,
//   refund_already_exists_for_return, refund_exceeds_refundable_amount.
// - 502, a new attempt is recorded: refund_rejected (refused, can be retried again),
//   refund_outcome_unknown (needs reconciling before any retry).
export type RetryRefundErrorCode =
  | 'refund_not_failed'
  | 'refund_retry_not_supported'
  | 'refund_already_exists_for_return'
  | 'refund_exceeds_refundable_amount'
  | 'refund_rejected'
  | 'refund_outcome_unknown';

const RETRY_REFUND_ERROR_CODES: RetryRefundErrorCode[] = [
  'refund_not_failed',
  'refund_retry_not_supported',
  'refund_already_exists_for_return',
  'refund_exceeds_refundable_amount',
  'refund_rejected',
  'refund_outcome_unknown',
];

export const getRetryRefundErrorCode = (error: unknown): RetryRefundErrorCode | null => {
  const code = (error as { error?: unknown } | null)?.error;
  return RETRY_REFUND_ERROR_CODES.includes(code as RetryRefundErrorCode) ? (code as RetryRefundErrorCode) : null;
};

// POST /admin/refunds/{id}/retry (admin only, no body). Sends a new gateway refund
// with the same payment and amounts as a failed attempt; the failed one stays on record.
const retryRefund = async ({ refundId }: RetryRefundVars): Promise<RetryRefundResponse> => {
  const response = await axios.post<RetryRefundResponse>(`/admin/refunds/${refundId}/retry`);
  return response.data;
};

export const useRetryRefund = (): UseMutationResult<RetryRefundResponse, unknown, RetryRefundVars> =>
  useMutation({
    mutationFn: retryRefund,
  });

export default useRetryRefund;
export { retryRefund };
