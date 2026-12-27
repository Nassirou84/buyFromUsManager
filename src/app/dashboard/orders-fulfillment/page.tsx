'use client';

import type React from 'react';
import { Suspense, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import useLocales from '@/locales/use-locales';
import { parseOption, parsePage, useUrlSearch, useUrlState } from '@/hooks/use-url-state';
import useGetOrders, { ORDER_DETAIL_SEED_KEY, ORDERS_PAGE_SIZE, OrderSort, DEFAULT_ORDER_SORT } from '@/api/order/get-orders';
import useGetOrderSummary from '@/api/order/get-summary';
import { OrdersView } from '@/sections/orders-fulfillment/OrdersView';
import { RawOrderStatus } from '@/sections/orders-fulfillment/types';
import { mapApiOrderToFulfillment } from '@/sections/orders-fulfillment/mapper';

const ORDER_STATUSES: readonly ('all' | RawOrderStatus)[] = [
  'all', 'placed', 'processed', 'in_transit', 'arrived_in_facility', 'out_for_delivery', 'delivered', 'cancelled',
];
const ORDER_SORTS: readonly OrderSort[] = ['newest', 'oldest', 'priority'];
const ORDERS_URL_DEFAULTS = { page: '1', q: '', status: 'all', sort: DEFAULT_ORDER_SORT };

// Page, search, status and sort live in the URL (?status=…&sort=…&q=…&page=2) so a view can be reloaded or shared.
function OrdersList(): React.JSX.Element {
  const { t } = useLocales();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [urlState, setUrlState] = useUrlState(ORDERS_URL_DEFAULTS);
  const statusFilter = parseOption(urlState.status, ORDER_STATUSES, 'all');
  const sort = parseOption(urlState.sort, ORDER_SORTS, DEFAULT_ORDER_SORT);
  const page = parsePage(urlState.page);
  const debouncedSearch = urlState.q;
  // The uid search is committed once typing pauses; a new search starts from page 1.
  const [search, setSearch] = useUrlSearch(urlState.q, (q) => setUrlState({ q, page: '1' }));
  const setPage = (next: number): void => setUrlState({ page: String(next) });

  // "all" fetches every status; otherwise the backend filters on the exact status.
  const statusValues = statusFilter === 'all' ? undefined : [statusFilter];
  const { data, isLoading, isFetching } = useGetOrders(page, statusValues, debouncedSearch || undefined, sort);
  const { data: summary } = useGetOrderSummary();

  const orders = useMemo(
    () => (data?.orders ?? []).map((o) => mapApiOrderToFulfillment(o, t)),
    [data, t]
  );

  return (
    <OrdersView
      orders={orders}
      summary={summary}
      isLoading={isLoading}
      isFetching={isFetching}
      statusFilter={statusFilter}
      onStatusFilterChange={(status) => setUrlState({ status, page: '1' })}
      sortValue={sort}
      onSortChange={(value) => setUrlState({ sort: value, page: '1' })}
      searchValue={search}
      onSearchChange={setSearch}
      page={page}
      pageSize={ORDERS_PAGE_SIZE}
      totalItems={data?.totalItems ?? 0}
      onPageChange={setPage}
      onScanOrder={(uid) => router.push(`/dashboard/orders-fulfillment/${encodeURIComponent(uid)}`)}
      onOpenOrder={(order) => {
        // Seed the detail page so it paints immediately, then navigate by uid.
        queryClient.setQueryData([ORDER_DETAIL_SEED_KEY, order.uid], order);
        router.push(`/dashboard/orders-fulfillment/${encodeURIComponent(order.uid)}`);
      }}
    />
  );
}

// useSearchParams must sit inside Suspense (Next.js docs).
export default function Page(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <OrdersList />
    </Suspense>
  );
}
