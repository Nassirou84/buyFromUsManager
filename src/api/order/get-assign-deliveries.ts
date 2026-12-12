import axios from "@/utils/axios";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

export const GET_ASSIGN_DELIVERIES_QUERY_KEY = 'GET_ASSIGN_DELIVERIES';

// The order fields exposed through the assignDelivery:read serialization group.
export interface AssignDeliveryOrder {
  uid?: string | null;
  fullName?: string | null;
  street?: string | null;
  city?: string | null;
  state?: string | null;
  status?: string | null;
  phone?: string | null;
  isPriority?: boolean | null;
  estimatedDeliveryAt?: string | null;
}

// AssignDelivery.type: a regular delivery, a return pickup from the customer, or the
// redelivery of a returned item.
export type AssignDeliveryType = 'delivery' | 'return_collection' | 'redelivery_return_item';

// The product return fields exposed through assignDelivery:driver (return_collection and
// redelivery_return_item stops). `returnOrder` carries the customer's contact and the
// pickup / drop-off address.
export interface AssignDeliveryReturn {
  uid?: string | null;
  status?: string | null;
  email?: string | null;
  createdAt?: string | null;
  refundtype?: 'refund' | 'credit' | null;
  /** The customer's note on the return. */
  additionalDetails?: string | null;
  returnOrder?: AssignDeliveryOrder | null;
}

// The rejected item a redelivery_return_item stop brings back to the customer.
export interface AssignDeliveryReturnItem {
  id?: number;
  quantity?: number | null;
  reason?: string | null;
  itemCondition?: string | null;
  decision?: string | null;
  orderItem?: {
    product?: { title?: string | null } | null;
    productSerialNumber?: string | null;
  } | null;
}

export interface ApiAssignDelivery {
  id: number;
  createdAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  signedName?: string | null;
  // Date the driver is scheduled to deliver this stop, chosen by the admin when assigning.
  scheduledFor?: string | null;
  isCompleted: boolean;
  // The driver has started this trip but not yet completed it.
  isStarted?: boolean | null;
  /** Null on rows created before types existed: treat as "delivery". */
  type?: AssignDeliveryType | null;
  assignOrder?: AssignDeliveryOrder | null;
  /** Set on return_collection and redelivery_return_item stops (assignOrder is null there). */
  productReturn?: AssignDeliveryReturn | null;
  /** Set on redelivery_return_item stops: the rejected item going back to the customer. */
  productReturnItem?: AssignDeliveryReturnItem | null;
}

// GET /driver/{driver}/assign-deliveries (HOST_API already includes /api) — the API Platform
// collection of deliveries assigned to a driver. We ask for plain JSON so the response is a
// bare array rather than a JSON-LD/Hydra envelope.
export const getAssignDeliveries = async (
  driverId: number | string,
): Promise<ApiAssignDelivery[]> => {
  const response = await axios.get(`/driver/${driverId}/assign-deliveries`, {
    headers: { Accept: 'application/json' },
  });
  const data = response.data;
  if (Array.isArray(data)) return data;
  // Fallback for a Hydra-shaped response, depending on the API Platform version.
  return data?.['member'] ?? data?.['hydra:member'] ?? [];
};

const useGetAssignDeliveries = (driverId?: number | string | null) =>
  useQuery({
    queryKey: [GET_ASSIGN_DELIVERIES_QUERY_KEY, driverId],
    queryFn: () => getAssignDeliveries(driverId as number | string),
    enabled: driverId != null && driverId !== '',
    placeholderData: keepPreviousData,
  });

export { useGetAssignDeliveries };
export default useGetAssignDeliveries;
