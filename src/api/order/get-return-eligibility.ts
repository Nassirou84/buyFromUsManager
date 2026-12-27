import axios from "@/utils/axios";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

export const GET_RETURN_ELIGIBILITY_QUERY_KEY = 'GET_RETURN_ELIGIBILITY';

/** Why a return can't be opened on the order (null when it can). */
export type ReturnIneligibleReason =
  | 'only_delivered_orders_allowed'
  | 'order_not_delivered'
  | 'return_window_expired'
  | 'nothing_left_to_return';

export interface ReturnEligibilityItem {
  /** Order item id, sent back as `itemId` when creating the return. */
  id: number;
  title: string;
  image: string;
  variant: string;
  /** Ordered quantity. */
  quantity: number;
  /** Units already claimed by another return (rejected lines don't count). */
  returnedQuantity: number;
  /** What can still be returned. */
  availableQuantity: number;
}

export interface ReturnEligibility {
  eligible: boolean;
  reason: ReturnIneligibleReason | null;
  /** The order email; the return must use it, as on the storefront. */
  email: string;
  deliveredAt: string | null;
  /** End of the 5-day return window (ISO 8601). */
  returnWindowEndsAt: string | null;
  /** Store credit needs a customer account; guest orders can only be refunded. */
  acceptStoreCredit: boolean;
  items: ReturnEligibilityItem[];
}

// GET /admin/orders/{uid}/return-eligibility (AdminOrderReturnController): whether an admin can open
// a return on the order (delivered, within 5 days of delivery, something left to return).
export const getReturnEligibility = async (uid: string): Promise<ReturnEligibility> => {
  const response = await axios.get<ReturnEligibility>(`/admin/orders/${encodeURIComponent(uid)}/return-eligibility`);
  return response.data;
};

export const useGetReturnEligibility = (uid: string, enabled = true): UseQueryResult<ReturnEligibility> =>
  useQuery({
    queryKey: [GET_RETURN_ELIGIBILITY_QUERY_KEY, uid],
    queryFn: () => getReturnEligibility(uid),
    enabled: enabled && !!uid,
  });

export default useGetReturnEligibility;
