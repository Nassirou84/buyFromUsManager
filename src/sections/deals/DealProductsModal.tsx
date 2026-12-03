import React, { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatWithCurrency } from '@/utils/lodash';
import useGetAllProducts from '@/api/product/get-all-products';
import { useGetCategories } from '@/api/categories/get-all-categories';
import {
  GET_DEAL_PRODUCTS_QUERY_KEY,
  GET_DEALS_QUERY_KEY,
  useAddDealProduct,
  useGetDealProducts,
  useRemoveDealProduct,
  useUpdateDealProduct,
} from '@/api/deal/deals';
import type { DealCampaign, DealError, DealProduct, DealProductSettings } from '@/types/deal';
import type { Product } from '@/types/product';

type Tab = 'in' | 'add';
type Translate = (key: string, options?: Record<string, unknown>) => string;

// The admin product list (/admin/get-products) returns this many products per page.
const PAGE_SIZE = 9;
const SEARCH_DELAY_MS = 300;
const DEFAULT_PERCENT = 10;

const selectClass =
  'h-10 px-3 text-[13px] text-[#0b1c30] dark:text-white bg-[#eff4ff] dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#004ac6] disabled:opacity-50';
const smallInputClass =
  'h-8 px-2 text-[13px] text-[#0b1c30] dark:text-white bg-[#eff4ff] dark:bg-slate-800 rounded-md focus:outline-none focus:ring-1 focus:ring-[#004ac6] tabular-nums';

// Product's category / subcategory types do not resolve (types/product.d.ts): read the title explicitly.
const titleOf = (value: unknown): string | undefined => (value as { title?: string } | null | undefined)?.title;
const coverOf = (product: Product): string | undefined => (product.photos?.find((p) => p.isCover) ?? product.photos?.[0])?.url;

const Thumb: React.FC<{ src?: string | null }> = ({ src }) => (
  <span className="w-11 h-11 rounded-md bg-[#eff4ff] dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0">
    {src ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" className="w-full h-full object-cover" />
    ) : (
      <Icon name="image" className="text-[18px] text-[#737686]" />
    )}
  </span>
);

/** The settings typed in a row, or null with a toast when they are not valid. */
const readSettings = (percent: string, limit: string, t: Translate): DealProductSettings | null => {
  const discountPercent = Number(percent);
  if (!Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 90) {
    toast.error(t('deal_percent_invalid'));
    return null;
  }
  if (limit.trim() === '') return { discountPercent, quantityLimit: null };
  const quantityLimit = Number(limit);
  if (!Number.isInteger(quantityLimit) || quantityLimit < 1) {
    toast.error(t('deal_limit_invalid'));
    return null;
  }
  return { discountPercent, quantityLimit };
};

/** The message for an error of the deal products endpoints. */
const errorMessage = (error: DealError, t: Translate): string => {
  switch (error.error) {
    case 'product_in_another_deal':
      return t('deal_error_in_another_deal', { title: error.campaign?.title ?? '' });
    case 'product_already_in_deal':
      return t('deal_error_already_in');
    case 'invalid_quantity_limit':
      return t('deal_error_limit_below_sold', { min: error.min ?? 1 });
    case 'invalid_discount_percent':
      return t('deal_percent_invalid');
    default:
      return t('deal_product_save_failed');
  }
};

interface DealProductsModalProps {
  /** The campaign whose products are managed; null when closed. */
  deal: DealCampaign | null;
  onClose: () => void;
}

/**
 * The products of a deal campaign: the current ones (percentage and quantity limit editable, removable), and an
 * "Add" tab to search the catalog by text, category and subcategory and add products one at a time.
 */
export const DealProductsModal: React.FC<DealProductsModalProps> = ({ deal, onClose }) => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('in');
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);

  const dealId = deal?.id;
  const { data: products = [], isLoading, isError } = useGetDealProducts(dealId);
  const { data: categories = [] } = useGetCategories();
  const { data: found, isLoading: isSearching } = useGetAllProducts(page, {
    keyword: keyword || undefined,
    category: category || undefined,
    subCategory: subcategory || undefined,
  });
  const { mutateAsync: addProduct } = useAddDealProduct();
  const { mutateAsync: updateProduct } = useUpdateDealProduct();
  const { mutateAsync: removeProduct } = useRemoveDealProduct();

  useEffect(() => {
    setTab('in');
  }, [dealId]);

  // Search as the admin types, once they pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      setKeyword(search.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const subcategories = useMemo(() => categories.find((c) => c.title === category)?.subcategories ?? [], [categories, category]);
  const inDeal = useMemo(() => new Set(products.map((p) => p.id)), [products]);
  const totalPages = Math.max(1, Math.ceil((found?.totalItems ?? 0) / PAGE_SIZE));

  const applyList = (list: DealProduct[]): void => {
    queryClient.setQueryData([GET_DEAL_PRODUCTS_QUERY_KEY, dealId], list);
    void queryClient.invalidateQueries({ queryKey: GET_DEALS_QUERY_KEY });
  };

  /**
   * Sends a change; a discount below cost is sent again with allowLoss once the admin confirms it. True when saved.
   */
  const save = async (
    productId: number,
    settings: DealProductSettings,
    send: (variables: { dealId: number; productId: number; settings: DealProductSettings }) => Promise<DealProduct[]>,
  ): Promise<boolean> => {
    if (dealId === undefined) return false;
    setBusyId(productId);
    try {
      applyList(await send({ dealId, productId, settings }));
      return true;
    } catch (error: unknown) {
      const dealError = (error ?? {}) as DealError;
      if (dealError.error === 'deal_below_cost') {
        const confirmed = window.confirm(
          t('deal_confirm_loss', { percent: settings.discountPercent ?? '', max: dealError.maxDiscountWithoutLoss ?? 0 }),
        );
        if (!confirmed) return false;
        try {
          applyList(await send({ dealId, productId, settings: { ...settings, allowLoss: true } }));
          return true;
        } catch (retryError: unknown) {
          toast.error(errorMessage((retryError ?? {}), t));
          return false;
        }
      }
      toast.error(errorMessage(dealError, t));
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const handleAdd = async (product: Product, settings: DealProductSettings): Promise<void> => {
    if (await save(product.id, settings, addProduct)) {
      toast.success(t('deal_product_added', { title: product.title ?? '' }));
    }
  };

  const handleUpdate = async (product: DealProduct, settings: DealProductSettings): Promise<void> => {
    if (await save(product.id, settings, updateProduct)) {
      toast.success(t('deal_product_updated', { title: product.title ?? '' }));
    }
  };

  const handleRemove = async (product: DealProduct): Promise<void> => {
    if (dealId === undefined) return;
    setBusyId(product.id);
    try {
      applyList(await removeProduct({ dealId, productId: product.id }));
      toast.success(t('deal_product_removed', { title: product.title ?? '' }));
    } catch {
      toast.error(t('deal_product_remove_failed'));
    } finally {
      setBusyId(null);
    }
  };

  const tabClass = (active: boolean): string =>
    `px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
      active ? 'bg-[#004ac6] text-white' : 'text-[#565e74] dark:text-slate-300 hover:bg-[#eff4ff] dark:hover:bg-slate-800'
    }`;

  const renderCurrent = (): React.ReactNode => {
    if (isLoading) return <p className="p-4 text-sm text-[#565e74]">{t('deal_products_loading')}</p>;
    if (isError) return <p className="p-4 text-sm text-red-600">{t('deal_products_load_failed')}</p>;
    if (products.length === 0) {
      return (
        <div className="p-6 flex flex-col items-center gap-3 text-center">
          <Icon name="percent" className="text-[28px] text-[#737686]" />
          <p className="text-sm text-[#565e74] dark:text-slate-400">{t('deal_products_empty')}</p>
          <button type="button" onClick={() => setTab('add')} className="px-4 py-2 bg-[#004ac6] text-white text-xs font-semibold rounded-lg">
            {t('deal_products_add_first')}
          </button>
        </div>
      );
    }
    return products.map((p) => (
      <DealProductRow key={p.id} product={p} busy={busyId === p.id} onSave={(settings) => void handleUpdate(p, settings)} onRemove={() => void handleRemove(p)} />
    ));
  };

  const renderSearch = (): React.ReactNode => (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="relative sm:col-span-3">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-[#737686]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('deal_search_placeholder')}
            aria-label={t('deal_search_placeholder')}
            className="w-full h-10 pl-9 pr-3 text-[13px] text-[#0b1c30] dark:text-white bg-[#eff4ff] dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#004ac6]"
            type="search"
          />
        </div>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setSubcategory('');
            setPage(1);
          }}
          aria-label={t('deal_filter_category')}
          className={selectClass}
        >
          <option value="">{t('deal_all_categories')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.title}>{c.title}</option>
          ))}
        </select>
        <select
          value={subcategory}
          onChange={(e) => {
            setSubcategory(e.target.value);
            setPage(1);
          }}
          disabled={!category}
          aria-label={t('deal_filter_subcategory')}
          className={selectClass}
        >
          <option value="">{t('deal_all_subcategories')}</option>
          {subcategories.map((s) => (
            <option key={s.id} value={s.title}>{s.title}</option>
          ))}
        </select>
        <span className="self-center text-[11.5px] text-[#565e74] dark:text-slate-400 sm:text-right">{t('deal_search_results', { count: found?.totalItems ?? 0 })}</span>
      </div>

      <div className="flex flex-col gap-2">
        {isSearching && <p className="p-4 text-sm text-[#565e74]">{t('deal_search_loading')}</p>}
        {!isSearching && (found?.products ?? []).length === 0 && <p className="p-4 text-sm text-[#565e74] dark:text-slate-400">{t('deal_search_empty')}</p>}
        {(found?.products ?? []).map((product) => (
          <SearchResultRow
            key={product.id}
            product={product}
            added={inDeal.has(product.id)}
            busy={busyId === product.id}
            onAdd={(settings) => void handleAdd(product, settings)}
          />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} aria-label={t('deal_previous_page')} className="p-2 rounded-lg border border-[#e5eeff] dark:border-slate-700 disabled:opacity-40">
            <Icon name="chevron_left" className="text-[18px]" />
          </button>
          <span className="text-xs font-semibold text-[#565e74] tabular-nums">{page} / {totalPages}</span>
          <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} aria-label={t('deal_next_page')} className="p-2 rounded-lg border border-[#e5eeff] dark:border-slate-700 disabled:opacity-40">
            <Icon name="chevron_right" className="text-[18px]" />
          </button>
        </div>
      )}
    </>
  );

  return (
    <Dialog open={deal !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl w-[calc(100vw-24px)] max-h-[90vh] flex flex-col gap-4 bg-white dark:bg-[#131b2e] border-[#dce9ff] dark:border-slate-800 p-5 sm:p-6">
        <DialogHeader className="text-left">
          <div className="flex items-center gap-3 pr-6">
            <span className="w-3 h-10 rounded-full shrink-0" style={{ backgroundColor: deal?.color }} />
            <div className="min-w-0">
              <DialogTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white truncate">{deal?.title}</DialogTitle>
              <DialogDescription className="text-[12.5px] text-[#565e74] dark:text-slate-400">{t('deal_products_subtitle', { count: products.length })}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex gap-2" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'in'} onClick={() => setTab('in')} className={tabClass(tab === 'in')}>
            {t('deal_tab_products', { count: products.length })}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'add'} onClick={() => setTab('add')} className={tabClass(tab === 'add')}>
            {t('deal_tab_add')}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-1">{tab === 'in' ? renderCurrent() : renderSearch()}</div>
      </DialogContent>
    </Dialog>
  );
};

/** A product of the deal: its percentage and quantity limit can be changed, with the resulting price shown. */
const DealProductRow: React.FC<{
  product: DealProduct;
  busy: boolean;
  onSave: (settings: DealProductSettings) => void;
  onRemove: () => void;
}> = ({ product, busy, onSave, onRemove }) => {
  const { t } = useLocales();
  const [percent, setPercent] = useState(String(product.discountPercent));
  const [limit, setLimit] = useState(product.quantityLimit === null ? '' : String(product.quantityLimit));

  // Show the saved values again after each answer of the API.
  useEffect(() => {
    setPercent(String(product.discountPercent));
    setLimit(product.quantityLimit === null ? '' : String(product.quantityLimit));
  }, [product.discountPercent, product.quantityLimit]);

  const changed = percent !== String(product.discountPercent) || limit !== (product.quantityLimit === null ? '' : String(product.quantityLimit));
  const previewPercent = Number(percent);
  const preview = product.actualPrice !== null && Number.isFinite(previewPercent) ? Math.round((product.actualPrice * (100 - previewPercent)) / 100) : null;

  return (
    <div className="flex flex-col gap-2 p-2.5 rounded-lg border border-[#e5eeff] dark:border-slate-700">
      <div className="flex items-center gap-3">
        <Thumb src={product.coverImage} />
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white line-clamp-2">{product.title}</span>
          <span className="flex flex-wrap items-center gap-x-2 text-[11.5px] text-[#565e74] dark:text-slate-400">
            {preview !== null && <span className="font-bold text-rose-600">{formatWithCurrency(preview)}</span>}
            {product.actualPrice !== null && <span className="line-through">{formatWithCurrency(product.actualPrice)}</span>}
            <span>{[product.category, product.subcategory].filter(Boolean).join(' › ')}</span>
          </span>
        </span>
        <button
          type="button"
          onClick={onRemove}
          disabled={busy}
          title={t('deal_product_remove')}
          aria-label={t('deal_product_remove')}
          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors disabled:opacity-50"
        >
          <Icon name="delete" className="text-[18px]" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-14 text-[11.5px] text-[#565e74] dark:text-slate-400">
        <label className="inline-flex items-center gap-1.5">
          {t('deal_field_percent')}
          <input value={percent} onChange={(e) => setPercent(e.target.value)} className={`${smallInputClass} w-16`} inputMode="numeric" aria-label={t('deal_field_percent')} />
          %
        </label>
        <label className="inline-flex items-center gap-1.5">
          {t('deal_field_limit')}
          <input value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={t('deal_limit_none')} className={`${smallInputClass} w-24`} inputMode="numeric" aria-label={t('deal_field_limit')} />
        </label>
        <span className="tabular-nums">
          {product.quantityLimit === null
            ? t('deal_sold_unlimited', { sold: product.soldQuantity })
            : t('deal_sold_of', { sold: product.soldQuantity, limit: product.quantityLimit })}
        </span>
        <span className="tabular-nums" title={t('stats_basket_adds_hint')}>
          {t('deal_product_basket_adds', { count: product.basketAddCount ?? 0, units: product.basketAddQuantity ?? 0 })}
        </span>
        <span className="tabular-nums" title={t('stats_purchases_hint')}>
          {t('deal_product_purchases', { count: product.purchaseCount ?? 0 })}
        </span>
        <span className={product.belowCost ? 'px-1.5 rounded bg-red-100 text-red-700 font-semibold' : ''}>
          {product.belowCost ? t('deal_below_cost_badge', { max: product.maxDiscountWithoutLoss }) : t('deal_max_without_loss', { max: product.maxDiscountWithoutLoss })}
        </span>
        {changed && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              const settings = readSettings(percent, limit, t);
              if (settings) onSave(settings);
            }}
            className="ml-auto px-3 py-1.5 bg-[#004ac6] text-white text-xs font-semibold rounded-lg disabled:opacity-60"
          >
            {t('deal_save')}
          </button>
        )}
      </div>
    </div>
  );
};

/** A catalog product found by the search: its percentage and optional limit are set before adding it. */
const SearchResultRow: React.FC<{
  product: Product;
  added: boolean;
  busy: boolean;
  onAdd: (settings: DealProductSettings) => void;
}> = ({ product, added, busy, onAdd }) => {
  const { t } = useLocales();
  const [percent, setPercent] = useState(String(DEFAULT_PERCENT));
  const [limit, setLimit] = useState('');

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-2.5 rounded-lg border border-[#e5eeff] dark:border-slate-700">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <Thumb src={coverOf(product)} />
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white line-clamp-2">{product.title}</span>
          <span className="flex flex-wrap items-center gap-x-2 text-[11.5px] text-[#565e74] dark:text-slate-400">
            {product.actualPrice !== undefined && <span className="font-bold text-[#004ac6] dark:text-blue-400">{formatWithCurrency(product.actualPrice)}</span>}
            <span>{[titleOf(product.category), titleOf(product.subcategory)].filter(Boolean).join(' › ')}</span>
          </span>
        </span>
      </div>
      {added ? (
        <span className="self-end sm:self-center inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
          <Icon name="check" className="text-[16px]" />
          {t('deal_product_in')}
        </span>
      ) : (
        <div className="flex items-center gap-2 self-end sm:self-center">
          <input value={percent} onChange={(e) => setPercent(e.target.value)} className={`${smallInputClass} w-14`} inputMode="numeric" aria-label={t('deal_field_percent')} />
          <span className="text-xs text-[#565e74]">%</span>
          <input value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={t('deal_limit_none')} className={`${smallInputClass} w-24`} inputMode="numeric" aria-label={t('deal_field_limit')} />
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              const settings = readSettings(percent, limit, t);
              if (settings) onAdd(settings);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#004ac6] text-white hover:bg-[#2563eb] disabled:opacity-60"
          >
            <Icon name="add" className="text-[16px]" />
            {t('deal_product_add')}
          </button>
        </div>
      )}
    </div>
  );
};
