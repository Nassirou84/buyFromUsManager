import axios from "@/utils/axios";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ApiOrder } from "@/api/user/get-customer-orders";
import { type ApiProductReturn } from "@/api/returns/get-product-returns";

export const GET_ORDERS_AWAITING_DELIVERY_QUERY_KEY = 'GET_ORDERS_AWAITING_DELIVERY';

// GET /admin/orders-awaiting-delivery (HOST_API already includes /api) — orders in the
// "out_for_delivery" status that still need to be routed to a courier, plus "initiated"
// returns with no collection assigned yet (serialized with product_return:read). Both
// lists are paginated 10/page with the same `page`; `total` counts orders and
// `totalReturns` counts returns.
export const getOrdersAwaitingDelivery = async (
  page = 1,
): Promise<{ orders: ApiOrder[]; total: number; returns: ApiProductReturn[]; totalReturns: number; page: number }> => {
  const response = await axios.get('/admin/orders-awaiting-delivery', { params: { page } });
  return {
    orders: response.data['orders'] ?? [],
    total: response.data['total'] ?? 0,
    returns: response.data['returns'] ?? [],
    totalReturns: response.data['totalReturns'] ?? 0,
    page: Number(response.data['page'] ?? page),
  };
};

const useGetOrdersAwaitingDelivery = (page = 1) =>
  useQuery({
    queryKey: [GET_ORDERS_AWAITING_DELIVERY_QUERY_KEY, page],
    queryFn: () => getOrdersAwaitingDelivery(page),
    placeholderData: keepPreviousData,
  });

export { useGetOrdersAwaitingDelivery };
export default useGetOrdersAwaitingDelivery;
