import axios from "@/utils/axios";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { OrderCancellationResolution } from "./cancel-order";

export const GET_CANCELLATION_OPTIONS_QUERY_KEY = 'GET_CANCELLATION_OPTIONS';

/** What cancelling the order would give back (OrderCancellationService::options in the API repo). */
export interface CancellationOptions {
  /** Refundable to the customer's card / mobile money: the only part a refund sends back. */
  gatewayAmount: number;
  /** Paid otherwise (store credit spent on the order...): always given back as store credit. */
  creditAmount: number;
  totalAmount: number;
  currency: string;
  /** What the admin may choose for this order. */
  resolutions: OrderCancellationResolution[];
  /** Anything was paid: the admin must choose a resolution to cancel. */
  resolutionRequired: boolean;
}

// GET /admin/orders/{uid}/cancellation-options
export const getCancellationOptions = async (uid: string): Promise<CancellationOptions> => {
  const response = await axios.get<CancellationOptions>(`/admin/orders/${uid}/cancellation-options`);
  return response.data;
};

const useGetCancellationOptions = (uid: string | undefined, enabled = true): UseQueryResult<CancellationOptions> =>
  useQuery({
    queryKey: [GET_CANCELLATION_OPTIONS_QUERY_KEY, uid],
    queryFn: () => getCancellationOptions(uid as string),
    enabled: enabled && !!uid,
    // Always fresh: a refund elsewhere changes what is left.
    staleTime: 0,
    gcTime: 0,
  });

export default useGetCancellationOptions;
