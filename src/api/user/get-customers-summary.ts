import axios from "@/utils/axios";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

export const GET_CUSTOMERS_SUMMARY_QUERY_KEY = ['GET_CUSTOMERS_SUMMARY'];

// The API caches the summary for 5 minutes (CustomerSummaryService::CACHE_TTL), so
// refetching sooner would only return the same figures.
export const CUSTOMERS_SUMMARY_STALE_TIME = 5 * 60 * 1000;

// GET /admin/customers/summary (CustomerSummaryService in the API repo). Customers are accounts
// without a staff role; an order counts when it was paid and not cancelled.
export interface CustomersSummary {
  customers: {
    count: number;
    /** Customers with an order over the last `periodDays`. */
    orderedRecently: number;
    periodDays: number;
  };
  newCustomers: {
    /** Accounts created over the last `periodDays`. */
    count: number;
    /** Same count for the period before. */
    previousCount: number;
    periodDays: number;
  };
  averageBasket: {
    /** Average order amount over the last `periodDays`; null without orders. */
    amount: number | null;
    orders: number;
    currency: string;
    periodDays: number;
  };
  repeatRate: {
    /** Share of the customers who ever ordered that ordered at least twice (percent); null when none ordered. */
    rate: number | null;
    repeatCustomers: number;
    orderingCustomers: number;
  };
  generatedAt: string;
}

export const getCustomersSummary = async (): Promise<CustomersSummary> => {
  const response = await axios.get<CustomersSummary>('/admin/customers/summary');
  return response.data;
};

const useGetCustomersSummary = (): UseQueryResult<CustomersSummary> =>
  useQuery({
    queryKey: GET_CUSTOMERS_SUMMARY_QUERY_KEY,
    queryFn: getCustomersSummary,
    staleTime: CUSTOMERS_SUMMARY_STALE_TIME,
  });

export default getCustomersSummary;
export { useGetCustomersSummary };
