import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { type ApiProductReturn } from "./get-product-returns";

export interface CompleteProductReturnVars {
  /** Product return uid. */
  uid: string;
}

export interface CompleteProductReturnResponse {
  success: boolean;
  /** The completed return, serialized with product_return:read (same shape as GET by uid). */
  productReturn?: ApiProductReturn;
}

// Error codes in the rejected body ({ error }):
// - cannot_complete_return (409): not allowed in the current state, nothing was refunded.
// - refund_rejected (502): the gateway refused the refund; it's recorded and can be retried.
// - refund_outcome_unknown (502): the gateway outcome is unknown; retries are blocked
//   until the refund is reconciled.
export type CompleteProductReturnErrorCode =
  | 'cannot_complete_return'
  | 'refund_rejected'
  | 'refund_outcome_unknown'
  // A return whose pickup was refused: closable only 14 days after the refusal, and not
  // while a new pickup is on.
  | 'refusal_waiting_period_not_over'
  | 'return_pickup_pending';

const ERROR_CODES: CompleteProductReturnErrorCode[] = [
  'cannot_complete_return',
  'refund_rejected',
  'refund_outcome_unknown',
  'refusal_waiting_period_not_over',
  'return_pickup_pending',
];

export const getCompleteReturnErrorCode = (error: unknown): CompleteProductReturnErrorCode | null => {
  const code = (error as { error?: unknown } | null)?.error;
  return ERROR_CODES.includes(code as CompleteProductReturnErrorCode) ? (code as CompleteProductReturnErrorCode) : null;
};

// POST /product-returns/{uid}/complete (admin only, no body). Applies the
// complete_return transition (collected -> completed), refunds the approved lines
// (gateway refund or store credit) and returns the updated return. A return whose pickup
// was refused (still initiated) is closed instead without any refund, once
// refusedCloseAvailableAt has passed.
const completeProductReturn = async ({ uid }: CompleteProductReturnVars): Promise<CompleteProductReturnResponse> => {
  const response = await axios.post<CompleteProductReturnResponse>(`/product-returns/${uid}/complete`);
  return response.data;
};

export const useCompleteProductReturn = (): UseMutationResult<
  CompleteProductReturnResponse,
  unknown,
  CompleteProductReturnVars
> =>
  useMutation({
    mutationFn: completeProductReturn,
  });

export default useCompleteProductReturn;
export { completeProductReturn };
