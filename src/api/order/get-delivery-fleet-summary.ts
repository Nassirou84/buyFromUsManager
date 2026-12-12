import axios from "@/utils/axios";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

export const GET_DELIVERY_FLEET_SUMMARY_QUERY_KEY = ['GET_DELIVERY_FLEET_SUMMARY'];

// The API caches the summary for 5 minutes (DeliveryFleetSummaryService::CACHE_TTL), so
// refetching sooner would only return the same figures.
export const DELIVERY_FLEET_SUMMARY_STALE_TIME = 5 * 60 * 1000;

// GET /admin/delivery-fleet/summary (DeliveryFleetSummaryService in the API repo). A "run" is
// one driver assignment: a delivery, a return collection or a rejected item taken back.
export interface DeliveryFleetSummary {
  drivers: {
    total: number;
    /** Drivers with a started, unfinished run. */
    onRoad: number;
    /** Drivers with any unfinished run, started or not. */
    busy: number;
    /** Drivers with no unfinished run. */
    free: number;
  };
  runs: {
    open: number;
    inProgress: number;
    deliveries: number;
    collections: number;
    redeliveries: number;
  };
  queue: {
    /** Orders out for delivery with no driver assigned (the dispatch panel's queue). */
    ordersToAssign: number;
    priorityOrders: number;
    /** Initiated returns no driver has been sent to collect. */
    returnsToCollect: number;
  };
  performance: {
    periodDays: number;
    /** Order deliveries completed over the last `periodDays`. */
    completed: number;
    completedToday: number;
    /** Average time from start to completion of a delivery, in minutes; null without data. */
    averageMinutes: number | null;
    /** Share of the scheduled deliveries completed on or before their day (percent); null when none was scheduled. */
    onTimeRate: number | null;
    scheduledCompleted: number;
  };
  generatedAt: string;
}

export const getDeliveryFleetSummary = async (): Promise<DeliveryFleetSummary> => {
  const response = await axios.get<DeliveryFleetSummary>('/admin/delivery-fleet/summary');
  return response.data;
};

const useGetDeliveryFleetSummary = (): UseQueryResult<DeliveryFleetSummary> =>
  useQuery({
    queryKey: GET_DELIVERY_FLEET_SUMMARY_QUERY_KEY,
    queryFn: getDeliveryFleetSummary,
    staleTime: DELIVERY_FLEET_SUMMARY_STALE_TIME,
  });

export default useGetDeliveryFleetSummary;
export { useGetDeliveryFleetSummary };
