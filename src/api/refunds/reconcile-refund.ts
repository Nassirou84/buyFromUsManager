import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { type RetryRefundResponse } from "@/api/refunds/retry-refund";

// - sync: only apply what Paystack reports.
// - processed: the admin confirmed the customer received the money (note required).
// - failed: the admin confirmed nothing was sent; only accepted when Paystack has no
//   matching refund at all (note required).
export type ReconcileResolution = 'sync' | 'processed' | 'failed';

export interface ReconcileRefundVars {
  /** Refund.id of the needs_attention attempt. */
  refundId: number;
  resolution: ReconcileResolution;
  note?: string;
}

// Paystack is always asked first (RefundService::reconcile()):
// - resolved_by_gateway: Paystack had a final status; it was applied instead of the choice.
// - resolved_manually: Paystack had none; the admin's choice was applied.
// - still_unresolved: `sync` only, Paystack still has no final status.
export type ReconcileOutcome = 'resolved_by_gateway' | 'resolved_manually' | 'still_unresolved';

export interface ReconcileRefundResponse {
  success: boolean;
  outcome: ReconcileOutcome;
  refund: RetryRefundResponse['refund'];
}

// Error codes in the rejected body ({ error }):
// - 400, nothing changed: refund_resolution_invalid, refund_resolution_note_required.
// - 404: refund_not_found.
// - 409: refund_not_awaiting_reconciliation (already resolved),
//   refund_exists_on_gateway (`failed` refused: Paystack has a refund for it).
// - 502, nothing changed: gateway_unavailable (Paystack couldn't be reached).
export type ReconcileRefundErrorCode =
  | 'refund_resolution_invalid'
  | 'refund_resolution_note_required'
  | 'refund_not_found'
  | 'refund_not_awaiting_reconciliation'
  | 'refund_exists_on_gateway'
  | 'gateway_unavailable';

const RECONCILE_REFUND_ERROR_CODES: ReconcileRefundErrorCode[] = [
  'refund_resolution_invalid',
  'refund_resolution_note_required',
  'refund_not_found',
  'refund_not_awaiting_reconciliation',
  'refund_exists_on_gateway',
  'gateway_unavailable',
];

export const getReconcileRefundErrorCode = (error: unknown): ReconcileRefundErrorCode | null => {
  const code = (error as { error?: unknown } | null)?.error;
  return RECONCILE_REFUND_ERROR_CODES.includes(code as ReconcileRefundErrorCode)
    ? (code as ReconcileRefundErrorCode)
    : null;
};

// POST /admin/refunds/{id}/reconcile (admin only). Body: { resolution, note? }.
// Resolves a refund whose outcome is unknown (needs_attention).
const reconcileRefund = async ({ refundId, resolution, note }: ReconcileRefundVars): Promise<ReconcileRefundResponse> => {
  const response = await axios.post<ReconcileRefundResponse>(`/admin/refunds/${refundId}/reconcile`, {
    resolution,
    ...(note !== undefined ? { note } : {}),
  });
  return response.data;
};

export const useReconcileRefund = (): UseMutationResult<ReconcileRefundResponse, unknown, ReconcileRefundVars> =>
  useMutation({
    mutationFn: reconcileRefund,
  });

export default useReconcileRefund;
export { reconcileRefund };
