import axios from "@/utils/axios";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

export const GET_PRODUCT_RETURNS_SUMMARY_QUERY_KEY = ['GET_PRODUCT_RETURNS_SUMMARY'];

// The API caches the summary for 5 minutes (ProductReturnSummaryService::CACHE_TTL), so
// refetching sooner would only return the same figures.
export const PRODUCT_RETURNS_SUMMARY_STALE_TIME = 5 * 60 * 1000;

// GET /admin/product-returns/summary (ProductReturnSummaryService in the API repo).
export interface ProductReturnsSummary {
  open: {
    /** Returns not closed yet (initiated or collected). */
    count: number;
    /** Returns opened since midnight. */
    createdToday: number;
    /** Initiated returns no driver has been assigned to collect. */
    awaitingPickup: number;
    /** Still initiated after a driver refused the pickup. */
    pickupsRefused: number;
  };
  inspection: {
    /** Collected returns waiting to be inspected and completed. */
    count: number;
    /** Lines of those returns with no approve / reject decision yet. */
    itemsPendingDecision: number;
    /** When the oldest of them was opened (ISO 8601), null when none. */
    oldestOpenedAt: string | null;
  };
  refundedToday: {
    /** Refund plus store credit owed by the returns completed since midnight. */
    amount: number;
    count: number;
    currency: string;
    /** Gateway refunds whose outcome is unknown and must be reconciled. */
    refundsNeedingAttention: number;
  };
  returnRate: {
    /** Share of the orders delivered over the last `periodDays` that were returned (percent); null without deliveries. */
    rate: number | null;
    /** Same figure for the period before. */
    previousRate: number | null;
    periodDays: number;
    /** Most common return reason code (rr.reason_*) and its share of the returned lines, in percent. */
    topReason: { code: string; share: number } | null;
  };
  /** Returns per status (every backend status listed, 0 when none), shown on the status filters. */
  statusCounts?: Record<string, number>;
  generatedAt: string;
}

export const getProductReturnsSummary = async (): Promise<ProductReturnsSummary> => {
  const response = await axios.get<ProductReturnsSummary>('/admin/product-returns/summary');
  return response.data;
};

const useGetProductReturnsSummary = (): UseQueryResult<ProductReturnsSummary> =>
  useQuery({
    queryKey: GET_PRODUCT_RETURNS_SUMMARY_QUERY_KEY,
    queryFn: getProductReturnsSummary,
    staleTime: PRODUCT_RETURNS_SUMMARY_STALE_TIME,
  });

export default getProductReturnsSummary;
export { useGetProductReturnsSummary };
