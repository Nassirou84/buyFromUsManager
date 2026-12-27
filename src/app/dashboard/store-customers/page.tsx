'use client';

import type React from 'react';
import { Suspense, useMemo } from 'react';
import useGetCustomers, { CUSTOMERS_PAGE_SIZE } from '@/api/user/get-customers';
import { parseOption, parsePage, useUrlSearch, useUrlState } from '@/hooks/use-url-state';
import { StoreCustomersView } from '@/sections/store-customers/StoreCustomersView';
import { mapApiCustomer } from '@/sections/store-customers/mapper';

const STATUSES = ['all', 'new'] as const;
const CUSTOMERS_URL_DEFAULTS = { page: '1', q: '', status: 'all' };

// Page, search and status live in the URL (?q=…&status=new&page=2) so a view can be reloaded or shared.
function CustomersList(): React.JSX.Element {
  const [urlState, setUrlState] = useUrlState(CUSTOMERS_URL_DEFAULTS);
  const page = parsePage(urlState.page);
  const status = parseOption(urlState.status, STATUSES, 'all');
  // A new search starts from page 1.
  const [keyword, setKeyword] = useUrlSearch(urlState.q, (q) => setUrlState({ q, page: '1' }));

  const { data, isLoading, isError } = useGetCustomers(page, urlState.q, status === 'new');

  const customers = useMemo(() => (data?.customers ?? []).map(mapApiCustomer), [data]);

  return (
    <StoreCustomersView
      customers={customers}
      totalItems={data?.totalItems ?? 0}
      page={page}
      pageSize={CUSTOMERS_PAGE_SIZE}
      isLoading={isLoading}
      isError={isError}
      onPageChange={(next) => setUrlState({ page: String(next) })}
      searchValue={keyword}
      statusValue={status}
      onSearchChange={setKeyword}
      onStatusChange={(next) => setUrlState({ status: next, page: '1' })}
    />
  );
}

// useSearchParams must sit inside Suspense (Next.js docs).
export default function Page(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <CustomersList />
    </Suspense>
  );
}
