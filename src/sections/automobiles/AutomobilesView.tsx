'use client';

import React, { Suspense, useState } from 'react';
import { Car, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { parseOption, parsePage, useUrlSearch, useUrlState } from '@/hooks/use-url-state';
import {
  AUTOMOBILE_TYPES,
  AUTOMOBILES_PAGE_SIZE,
  GET_AUTOMOBILES_QUERY_KEY,
  type Automobile,
  type AutomobilePayload,
  type AutomobileType,
  getAutomobileErrorCode,
  useDeleteAutomobile,
  useGetAutomobiles,
  useSaveAutomobile,
} from '@/api/automobile/automobiles';
import { GET_AUTOMOBILE_SUGGESTIONS_QUERY_KEY } from '@/api/product/get-automobile-suggestions';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ProductThumb, ReturnsPagination } from '@/sections/returns-rmas/components';
import { AutomobileFormModal } from './AutomobileFormModal';

const TYPE_FILTERS = ['', ...AUTOMOBILE_TYPES] as const;
const URL_DEFAULTS = { page: '1', q: '', type: '' };

// Brand model, then trim / engine / transmission / body style when known.
const details = (automobile: Automobile): string =>
  [automobile.trim, automobile.engineType, automobile.transmissionType, automobile.bodyStyle].filter(Boolean).join(' · ');

const AutomobilesList: React.FC = () => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  // Page, search and type filter live in the URL so a filtered view survives a reload and Back undoes a change.
  const [urlState, setUrlState] = useUrlState(URL_DEFAULTS);
  const page = parsePage(urlState.page);
  const type = parseOption<AutomobileType | ''>(urlState.type, TYPE_FILTERS, '');
  const [search, setSearch] = useUrlSearch(urlState.q, (q) => setUrlState({ q, page: '1' }));

  const { data, isLoading, isError, isFetching, refetch } = useGetAutomobiles({ page, q: urlState.q, type });
  const { mutate: save, isPending: isSaving } = useSaveAutomobile();
  const { mutate: remove, isPending: isDeleting } = useDeleteAutomobile();
  // undefined = form closed, null = adding, a vehicle = editing it.
  const [editing, setEditing] = useState<Automobile | null | undefined>(undefined);
  const [toDelete, setToDelete] = useState<Automobile | null>(null);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const isFiltered = urlState.q !== '' || type !== '';

  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: [GET_AUTOMOBILES_QUERY_KEY] });
    // The product compatibility picker lists the same vehicles.
    void queryClient.invalidateQueries({ queryKey: [GET_AUTOMOBILE_SUGGESTIONS_QUERY_KEY] });
  };

  // Saved only once the backend accepted it; on error the form stays open so the admin can fix it.
  const handleSave = (values: AutomobilePayload): void => {
    const isNew = !editing;
    save(
      { id: editing?.id, data: values },
      {
        onSuccess: (saved) => {
          if (!isNew) {
            queryClient.setQueriesData<{ items: Automobile[] }>({ queryKey: [GET_AUTOMOBILES_QUERY_KEY] }, (prev) =>
              prev ? { ...prev, items: prev.items.map((a) => (a.id === saved.id ? saved : a)) } : prev,
            );
          }
          refresh();
          setEditing(undefined);
          toast.success(t(isNew ? 'automobile_toast_added' : 'automobile_toast_saved', { name: `${saved.brand} ${saved.model}` }));
        },
        onError: (error) => {
          const code = getAutomobileErrorCode(error);
          toast.error(t(code ? `automobile_error_${code}` : 'automobile_error_save'));
        },
      },
    );
  };

  const handleDelete = (): void => {
    if (!toDelete) return;
    const target = toDelete;
    remove(target.id, {
      onSuccess: () => {
        queryClient.setQueriesData<{ items: Automobile[]; total: number }>({ queryKey: [GET_AUTOMOBILES_QUERY_KEY] }, (prev) =>
          prev ? { ...prev, items: prev.items.filter((a) => a.id !== target.id), total: Math.max(0, prev.total - 1) } : prev,
        );
        refresh();
        setToDelete(null);
        // The last row of a page went: show the previous page.
        if (items.length === 1 && page > 1) setUrlState({ page: String(page - 1) });
        toast.success(t('automobile_toast_deleted', { name: `${target.brand} ${target.model}` }));
      },
      onError: (error) => {
        const code = getAutomobileErrorCode(error);
        if (code === 'automobile_not_found') {
          setToDelete(null);
          refresh();
        }
        toast.error(t(code ? `automobile_error_${code}` : 'automobile_error_delete'));
      },
    });
  };

  return (
    <div className="flex flex-col w-full gap-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-[#0b1c30] dark:text-white tracking-tight">{t('automobiles_title')}</h1>
            {!isLoading && (
              <span className="px-2.5 py-1 bg-[#e5eeff] dark:bg-slate-800 rounded-full text-[11px] text-[#0b1c30] dark:text-slate-200 font-medium">
                {t('automobiles_count', { count: total })}
              </span>
            )}
            {isFetching && !isLoading && <Loader2 size={16} className="text-[#565e74] animate-spin" />}
          </div>
          <p className="text-[13px] text-[#565e74] dark:text-slate-400 max-w-2xl">{t('automobiles_desc')}</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(null)}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-[#004ac6] hover:bg-[#2563eb] text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
        >
          <Plus size={16} />
          {t('automobile_add')}
        </button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[14rem] max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#737686]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t('automobiles_search')}
            placeholder={t('automobiles_search')}
            className="w-full h-10 pl-9 pr-3 text-sm text-[#0b1c30] dark:text-white bg-white dark:bg-[#131b2e] border border-[#e5eeff] dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#004ac6]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('automobile_field_type')}>
          {TYPE_FILTERS.map((value) => (
            <button
              key={value || 'all'}
              type="button"
              aria-pressed={type === value}
              onClick={() => setUrlState({ type: value, page: '1' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                type === value
                  ? 'bg-[#004ac6] text-white shadow-xs'
                  : 'bg-white dark:bg-[#131b2e] border border-[#e5eeff] dark:border-slate-700 text-[#0b1c30] dark:text-white hover:bg-[#eff4ff] dark:hover:bg-slate-800'
              }`}
            >
              {t(value ? `automobile_type_${value}` : 'automobiles_filter_all')}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 text-sm text-[#565e74] dark:text-slate-400 flex items-center gap-2">
          <Loader2 size={16} className="animate-spin" />
          {t('automobiles_loading')}
        </div>
      ) : isError ? (
        <div className="p-6 flex items-center gap-4">
          <span className="text-sm text-red-600">{t('automobiles_load_failed')}</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-4 py-2 text-xs font-semibold text-[#004ac6] dark:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            {t('automobiles_retry')}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center text-[#565e74] dark:text-slate-400 flex flex-col items-center gap-2 bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-slate-800">
          <Car size={32} className="text-[#2563eb]" />
          <span className="text-xs">{t(isFiltered ? 'automobiles_empty_filtered' : 'automobiles_empty')}</span>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-slate-800">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#eff4ff] dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-[#565e74] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('automobiles_col_vehicle')}</th>
                  <th className="px-4 py-3 font-semibold">{t('automobile_field_type')}</th>
                  <th className="px-4 py-3 font-semibold">{t('automobile_field_year')}</th>
                  <th className="px-4 py-3 font-semibold">{t('automobiles_col_details')}</th>
                  <th className="px-4 py-3 font-semibold text-right">{t('automobiles_col_products')}</th>
                  <th className="px-4 py-3 font-semibold text-right">
                    <span className="sr-only">{t('automobiles_col_actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5eeff] dark:divide-slate-800">
                {items.map((automobile) => (
                  <tr key={automobile.id} className="hover:bg-[#f8faff] dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-[#0b1c30] dark:text-white">
                      <div className="flex items-center gap-3">
                        <ProductThumb
                          src={automobile.imageUrl ?? undefined}
                          alt={`${automobile.brand} ${automobile.model}`}
                          className="w-12 h-9 rounded-md"
                        />
                        <span>
                          {automobile.brand} {automobile.model}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md bg-[#e5eeff] dark:bg-slate-700 text-[11px] font-medium text-[#0b1c30] dark:text-white">
                        {t(`automobile_type_${automobile.automobileType}`)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#0b1c30] dark:text-slate-200">{automobile.year ?? '—'}</td>
                    <td className="px-4 py-3 text-[#565e74] dark:text-slate-400">{details(automobile) || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-[#0b1c30] dark:text-slate-200">{automobile.productCount}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditing(automobile)}
                          aria-label={t('automobile_edit_aria', { name: `${automobile.brand} ${automobile.model}` })}
                          title={t('automobile_edit_title')}
                          className="p-1.5 text-[#565e74] dark:text-slate-400 hover:text-[#004ac6] hover:bg-[#eff4ff] dark:hover:bg-slate-800 rounded transition-colors"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(automobile)}
                          aria-label={t('automobile_delete_aria', { name: `${automobile.brand} ${automobile.model}` })}
                          title={t('automobile_delete')}
                          className="p-1.5 text-[#565e74] dark:text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ReturnsPagination
            page={page}
            pageSize={AUTOMOBILES_PAGE_SIZE}
            totalItems={total}
            shownCount={items.length}
            onPageChange={(next) => setUrlState({ page: String(next) })}
          />
        </>
      )}

      {editing !== undefined && (
        <AutomobileFormModal
          key={editing?.id ?? 'new'}
          initialData={editing}
          isSaving={isSaving}
          onClose={() => !isSaving && setEditing(undefined)}
          onSave={handleSave}
        />
      )}

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && !isDeleting && setToDelete(null)}>
        <AlertDialogContent className="bg-white dark:bg-slate-900 border-[#e5eeff] dark:border-slate-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[16px] text-[#0b1c30] dark:text-white">
              {t('automobile_delete_title', { name: toDelete ? `${toDelete.brand} ${toDelete.model}` : '' })}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] text-[#565e74] dark:text-slate-400">
              {toDelete && toDelete.productCount > 0
                ? t('automobile_delete_message_linked', { count: toDelete.productCount })
                : t('automobile_delete_message')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting} className="text-[13px]">
              {t('cancel')}
            </AlertDialogCancel>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-[13px] rounded-md shadow-sm transition-colors flex items-center justify-center gap-1.5 font-semibold disabled:opacity-50"
            >
              {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
              {t('automobile_delete')}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

// The list reads its filters from the URL (useSearchParams), which Next wants inside Suspense.
export const AutomobilesView: React.FC = () => (
  <Suspense fallback={null}>
    <AutomobilesList />
  </Suspense>
);
