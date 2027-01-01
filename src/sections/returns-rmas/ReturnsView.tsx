'use client';

import React, { Suspense, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { parseOption, parsePage, useUrlSearch, useUrlState } from '@/hooks/use-url-state';
import {
  PRODUCT_RETURN_STATUSES,
  PRODUCT_RETURNS_PAGE_SIZE,
  type ProductReturnStatus,
  useGetProductReturns,
} from '@/api/returns/get-product-returns';
import { RETURN_DETAIL_SEED_KEY } from '@/api/returns/get-product-return';
import { useGetProductReturnsSummary } from '@/api/returns/get-product-returns-summary';
import { mapApiProductReturn } from './mapper';
import {
  type DropOffFilter,
  type RefundFilter,
  ReturnsFilterBar,
  ReturnsHeader,
  ReturnsMetrics,
  ReturnsPagination,
  ReturnsQueue,
  type StatusTab,
} from './components';

const STATUS_TABS: readonly StatusTab[] = ['All', ...PRODUCT_RETURN_STATUSES];
const REFUND_FILTERS: readonly RefundFilter[] = ['all', 'refund', 'credit'];
const DROP_OFF_FILTERS: readonly DropOffFilter[] = ['all', 'with_driver', 'partial', 'dropped_off'];
const RETURNS_URL_DEFAULTS = { page: '1', q: '', status: 'All', refund: 'all', dropOff: 'all' };

const ReturnsList: React.FC = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  // Page, search and filters live in the URL (?status=…&refund=…&dropOff=…&q=…&page=2) so a view can be reloaded or shared.
  // Any change to the filters narrows the result set, so the list goes back to the first page.
  const [urlState, setUrlState] = useUrlState(RETURNS_URL_DEFAULTS);
  const activeTab = parseOption(urlState.status, STATUS_TABS, 'All');
  const refundFilter = parseOption(urlState.refund, REFUND_FILTERS, 'all');
  const dropOffFilter = parseOption(urlState.dropOff, DROP_OFF_FILTERS, 'all');
  const page = parsePage(urlState.page);
  const debouncedSearch = urlState.q;
  const [searchQuery, setSearchQuery] = useUrlSearch(urlState.q, (q) => setUrlState({ q, page: '1' }));
  // Shared with ReturnsMetrics (same query key), so this costs no extra request.
  const { data: returnsSummary } = useGetProductReturnsSummary();
  const setActiveTab = (status: StatusTab): void => setUrlState({ status, page: '1' });
  const setRefundFilter = (refund: RefundFilter): void => setUrlState({ refund, page: '1' });
  const setDropOffFilter = (dropOff: DropOffFilter): void => setUrlState({ dropOff, page: '1' });
  const setPage = (next: number): void => setUrlState({ page: String(next) });

  // Server-side filters map straight onto the backend collection filters:
  // `status` (exact), `refundtype` (exact), `keyword` (partial on uid / order uid) and `dropOff`.
  const statusValues: ProductReturnStatus[] | undefined =
    activeTab === 'All' ? undefined : [activeTab];
  const refundType = refundFilter === 'all' ? undefined : refundFilter;
  const { data, isLoading, isFetching } = useGetProductReturns(
    page,
    statusValues,
    refundType,
    debouncedSearch.trim() || undefined,
    dropOffFilter === 'all' ? undefined : dropOffFilter,
  );

  const totalItems = data?.totalItems ?? 0;
  const rmas = useMemo(() => (data?.returns ?? []).map(mapApiProductReturn), [data]);

  // Seed the clicked (already-mapped) return so the [uid] page paints instantly,
  // then navigate; the detail page still fetches the authoritative record by uid.
  const openReturn = (uid: string): void => {
    const seed = rmas.find((r) => r.id === uid);
    if (seed) queryClient.setQueryData([RETURN_DETAIL_SEED_KEY, uid], seed);
    router.push(`/dashboard/returns-rmas/${uid}`);
  };

  return (
    <div className="flex flex-col w-full gap-5">
      <ReturnsHeader />
      <ReturnsMetrics />
      <ReturnsFilterBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        refundFilter={refundFilter}
        onRefundFilterChange={setRefundFilter}
        dropOffFilter={dropOffFilter}
        onDropOffFilterChange={setDropOffFilter}
        statusCounts={returnsSummary?.statusCounts}
      />
      <ReturnsQueue
        rmas={rmas}
        totalItems={totalItems}
        isLoading={isLoading}
        isFetching={isFetching}
        onOpen={openReturn}
        footer={
          !isLoading && totalItems > 0 && (
            <ReturnsPagination
              page={page}
              pageSize={PRODUCT_RETURNS_PAGE_SIZE}
              totalItems={totalItems}
              shownCount={rmas.length}
              onPageChange={setPage}
            />
          )
        }
      />
    </div>
  );
};

// The list reads its filters from the URL (useSearchParams), which Next wants inside Suspense.
export const ReturnsView: React.FC = () => (
  <Suspense fallback={null}>
    <ReturnsList />
  </Suspense>
);
