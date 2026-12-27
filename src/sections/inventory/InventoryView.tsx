'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { parseOption, parsePage, useUrlSearch, useUrlState } from '@/hooks/use-url-state';
import { Icon } from '@/components/lucide-icon';
import {
  INVENTORY_PAGE_SIZE,
  type InventoryEntry,
  type InventoryFilters,
  type InventorySourceType,
  useGetInventory,
} from '@/api/inventory/get-inventory';
import { useUpdateInventory } from '@/api/inventory/update-inventory';
import { ProductThumb, ReturnsPagination } from '@/sections/returns-rmas/components';
import { AddInventoryModal } from './AddInventoryModal';
import { InventoryQuantityPrompt, type QuantityPromptValues } from './InventoryQuantityPrompt';
import { InventorySource } from './InventorySource';
import { refreshInventoryCache } from './inventory-cache';

const SEARCH_DELAY_MS = 300;

const SOURCE_TABS: { value: InventorySourceType | 'all'; labelKey: string }[] = [
  { value: 'all', labelKey: 'inventory_tab_all' },
  { value: 'stock', labelKey: 'inventory_source_stock' },
  { value: 'return', labelKey: 'inventory_source_return' },
  { value: 'sale', labelKey: 'inventory_source_sale' },
];

type AvailabilityFilter = 'all' | 'available' | 'unavailable';
const AVAILABILITY_FILTERS: readonly AvailabilityFilter[] = ['all', 'available', 'unavailable'];
const SOURCE_VALUES = SOURCE_TABS.map((tab) => tab.value);
const INVENTORY_URL_DEFAULTS = { page: '1', q: '', source: 'all', availability: 'all' };

const HEAD = 'px-4 py-3 text-left text-[11px] uppercase tracking-wider font-bold text-[#565e74] dark:text-slate-400 whitespace-nowrap';
const CELL = 'px-4 py-3 align-top';

const formatDate = (iso: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const Badge: React.FC<{ tone: 'good' | 'bad' | 'neutral'; children: React.ReactNode }> = ({ tone, children }) => (
  <span
    className={`inline-flex px-1.5 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${
      tone === 'good'
        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
        : tone === 'bad'
          ? 'bg-[#ffdad6] dark:bg-red-950/40 text-[#93000a] dark:text-red-300'
          : 'bg-[#e5eeff] dark:bg-slate-700 text-[#565e74] dark:text-slate-300'
    }`}
  >
    {children}
  </span>
);

// Every inventory entry with its source (stock added by an admin, a customer return, a sale), newest first.
const InventoryList: React.FC = () => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  // Page, search and filters live in the URL (?source=…&availability=…&q=…&page=2) so a view can be reloaded or shared.
  const [urlState, setUrlState] = useUrlState(INVENTORY_URL_DEFAULTS);
  const page = parsePage(urlState.page);
  const sourceTab = parseOption<InventorySourceType | 'all'>(urlState.source, SOURCE_VALUES, 'all');
  const availability = parseOption(urlState.availability, AVAILABILITY_FILTERS, 'all');
  const keyword = urlState.q;
  // A new search starts from page 1.
  const [search, setSearch] = useUrlSearch(urlState.q, (q) => setUrlState({ q, page: '1' }), SEARCH_DELAY_MS);
  const setPage = (next: number): void => setUrlState({ page: String(next) });
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryEntry | null>(null);

  const filters = useMemo<InventoryFilters>(
    () => ({
      type: sourceTab === 'all' ? undefined : sourceTab,
      search: keyword || undefined,
      isAvailable: availability === 'all' ? undefined : availability === 'available',
    }),
    [sourceTab, keyword, availability],
  );

  const { data, isLoading, isError, isFetching, refetch } = useGetInventory(page, filters);
  const { mutate: updateEntry, isPending: isUpdating } = useUpdateInventory();
  const items = data?.items ?? [];
  const totalItems = data?.totalItems ?? 0;
  const hasFilters = Boolean(filters.type || filters.search || filters.isAvailable !== undefined);

  const handleEditConfirm = (values: QuantityPromptValues): void => {
    if (!editing) return;
    updateEntry(
      { id: editing.id, ...values },
      {
        onSuccess: (entry) => {
          refreshInventoryCache(queryClient, entry);
          setEditing(null);
          toast.success(t('inventory_toast_updated'));
        },
        onError: () => {
          toast.error(t('inventory_toast_update_error'));
        },
      },
    );
  };

  return (
    <div className="flex flex-col w-full gap-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-[#0b1c30] dark:text-white tracking-tight">{t('inventory_title')}</h1>
            {!isLoading && (
              <span className="px-2.5 py-1 bg-[#e5eeff] dark:bg-slate-800 rounded-full text-[11px] text-[#0b1c30] dark:text-slate-200 font-medium">
                {t('inventory_count', { count: totalItems })}
              </span>
            )}
            {isFetching && !isLoading && <Icon name="progress_activity" className="text-[16px] text-[#565e74] animate-spin" />}
          </div>
          <p className="text-[13px] text-[#565e74] dark:text-slate-400 max-w-2xl">{t('inventory_desc')}</p>
        </div>
        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="flex items-center gap-1.5 px-4 h-10 rounded-lg bg-[#004ac6] hover:bg-[#2563eb] text-white text-[13px] font-semibold shadow-2xs transition-colors"
        >
          <Icon name="add" className="text-[18px]" />
          {t('inventory_add_title')}
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#131b2e] rounded-lg border border-[#e5eeff] dark:border-slate-800">
          {SOURCE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setUrlState({ source: tab.value, page: '1' });
              }}
              className={`px-3 py-1.5 rounded-md text-[12.5px] font-semibold transition-colors ${
                sourceTab === tab.value
                  ? 'bg-[#004ac6] text-white'
                  : 'text-[#565e74] dark:text-slate-400 hover:bg-[#eff4ff] dark:hover:bg-slate-800'
              }`}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>
        <select
          value={availability}
          onChange={(e) => {
            setUrlState({ availability: e.target.value, page: '1' });
          }}
          aria-label={t('inventory_filter_availability')}
          className="h-10 px-3 rounded-lg border border-[#e5eeff] dark:border-slate-800 bg-white dark:bg-[#131b2e] text-[12.5px] text-[#0b1c30] dark:text-white"
        >
          <option value="all">{t('inventory_filter_all_statuses')}</option>
          <option value="available">{t('inventory_status_available')}</option>
          <option value="unavailable">{t('inventory_status_unavailable')}</option>
        </select>
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-[#737686]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('inventory_search_placeholder')}
            aria-label={t('inventory_search_placeholder')}
            className="w-full h-10 pl-10 pr-3 rounded-lg border border-[#e5eeff] dark:border-slate-800 bg-white dark:bg-[#131b2e] text-[13px] text-[#0b1c30] dark:text-white placeholder:text-[#737686] focus:outline-hidden focus:ring-2 focus:ring-[#2563eb]"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 text-sm text-[#565e74] dark:text-slate-400 flex items-center gap-2">
          <Icon name="progress_activity" className="text-[16px] animate-spin" />
          {t('inventory_loading')}
        </div>
      ) : isError ? (
        <div className="p-6 flex items-center gap-4">
          <span className="text-sm text-red-600">{t('inventory_load_failed')}</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-4 py-2 text-xs font-semibold text-[#004ac6] dark:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            {t('inventory_retry')}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center text-[#565e74] dark:text-slate-400 flex flex-col items-center gap-2 bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-slate-800">
          <Icon name="inventory" className="text-[32px] text-[#2563eb]" />
          <span className="text-xs">{t(hasFilters ? 'inventory_empty_filtered' : 'inventory_empty')}</span>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-slate-800 shadow-2xs">
            <table className="w-full min-w-[960px] text-[13px]">
              <thead className="border-b border-[#e5eeff] dark:border-slate-800 bg-[#f8f9ff] dark:bg-[#0b1326]">
                <tr>
                  <th className={HEAD}>{t('inventory_col_product')}</th>
                  <th className={HEAD}>{t('inventory_col_serial')}</th>
                  <th className={`${HEAD} text-right`}>{t('inventory_col_quantity')}</th>
                  <th className={HEAD}>{t('inventory_col_source')}</th>
                  <th className={HEAD}>{t('inventory_col_status')}</th>
                  <th className={HEAD}>{t('inventory_col_dates')}</th>
                  <th className={HEAD}>
                    <span className="sr-only">{t('inventory_col_actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5eeff] dark:divide-slate-800">
                {items.map((entry) => {
                  const title = entry.product?.title || t('inventory_untitled_product');
                  return (
                    <tr key={entry.id} className="hover:bg-[#f8f9ff] dark:hover:bg-slate-800/40">
                      <td className={CELL}>
                        <div className="flex items-start gap-3 min-w-0 max-w-[300px]">
                          <ProductThumb src={entry.product?.coverImage ?? undefined} alt={title} className="w-11 h-11 rounded-md" />
                          <div className="flex flex-col min-w-0 gap-0.5">
                            {entry.product?.slug ? (
                              <a
                                href={`${process.env.NEXT_PUBLIC_STORE_FRONT_URL}/products/${entry.product.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={title}
                                className="font-semibold text-[#0b1c30] dark:text-white hover:text-[#004ac6] dark:hover:text-blue-400 hover:underline line-clamp-2"
                              >
                                {title}
                              </a>
                            ) : (
                              <span className="font-semibold text-[#0b1c30] dark:text-white line-clamp-2">{title}</span>
                            )}
                            {entry.product?.uid && <span className="text-[11px] font-mono text-[#565e74] dark:text-slate-400">{entry.product.uid}</span>}
                          </div>
                        </div>
                      </td>
                      <td className={CELL}>
                        {entry.serialNumber ? (
                          <span className="font-mono text-[12px] text-[#0b1c30] dark:text-white break-all">{entry.serialNumber}</span>
                        ) : (
                          <span className="text-[#737686]">—</span>
                        )}
                      </td>
                      <td className={`${CELL} text-right`}>
                        <span className={`text-[15px] font-bold tabular-nums ${entry.quantity === 0 ? 'text-[#ba1a1a] dark:text-red-400' : 'text-[#0b1c30] dark:text-white'}`}>
                          {entry.quantity}
                        </span>
                        {entry.source.type === 'return' && entry.source.returnedQuantity !== null && entry.source.returnedQuantity !== entry.quantity && (
                          <span className="block text-[11px] text-[#565e74] dark:text-slate-400 whitespace-nowrap">
                            {t('inventory_returned_quantity', { count: entry.source.returnedQuantity })}
                          </span>
                        )}
                      </td>
                      <td className={CELL}>
                        <InventorySource entry={entry} />
                      </td>
                      <td className={CELL}>
                        <div className="flex flex-col items-start gap-1">
                          <Badge tone={entry.isAvailable ? 'good' : 'bad'}>
                            {t(entry.isAvailable ? 'inventory_status_available' : 'inventory_status_unavailable')}
                          </Badge>
                          <Badge tone={entry.canBeResold === null ? 'neutral' : entry.canBeResold ? 'good' : 'bad'}>
                            {t(
                              entry.canBeResold === null
                                ? 'inventory_resellable_unknown'
                                : entry.canBeResold
                                  ? 'inventory_resellable_yes'
                                  : 'inventory_resellable_no',
                            )}
                          </Badge>
                        </div>
                      </td>
                      <td className={`${CELL} text-[11.5px] text-[#565e74] dark:text-slate-400 whitespace-nowrap`}>
                        <span className="block">{t('inventory_added_on', { date: formatDate(entry.createdAt) })}</span>
                        {entry.updatedAt && <span className="block">{t('inventory_updated_on', { date: formatDate(entry.updatedAt) })}</span>}
                      </td>
                      <td className={`${CELL} text-right`}>
                        <button
                          type="button"
                          onClick={() => setEditing(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#c3c6d7] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0b1c30] dark:text-white hover:bg-[#eff4ff] dark:hover:bg-slate-700 text-[12px] font-semibold transition-colors"
                        >
                          <Icon name="edit" className="text-[14px]" />
                          {t('inventory_edit_btn')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ReturnsPagination
            page={page}
            pageSize={INVENTORY_PAGE_SIZE}
            totalItems={totalItems}
            shownCount={items.length}
            onPageChange={setPage}
          />
        </>
      )}

      <AddInventoryModal open={isAddOpen} onClose={() => setIsAddOpen(false)} />
      <InventoryQuantityPrompt
        open={editing !== null}
        onClose={() => setEditing(null)}
        product={editing?.product ?? null}
        entry={editing}
        serialNumber={editing?.serialNumber}
        isPending={isUpdating}
        onConfirm={handleEditConfirm}
      />
    </div>
  );
};

// The list reads its filters from the URL (useSearchParams), which Next wants inside Suspense.
export const InventoryView: React.FC = () => (
  <Suspense fallback={null}>
    <InventoryList />
  </Suspense>
);
