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
  GET_COLLECTION_PRODUCTS_QUERY_KEY,
  useAddCollectionProduct,
  useGetCollectionProducts,
  useRemoveCollectionProduct,
} from '@/api/collection/collection-products';
import { GET_COLLECTIONS_QUERY_KEY } from '@/api/collection/get-collections';
import type { CollectionProduct, ProductCollection } from '@/types/collection';
import type { Product } from '@/types/product';

type Tab = 'in' | 'add';

// The admin product list (/admin/get-products) returns this many products per page.
const PAGE_SIZE = 9;
const SEARCH_DELAY_MS = 300;

const selectClass =
  'h-10 px-3 text-[13px] text-[#0b1c30] dark:text-white bg-[#eff4ff] dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#004ac6] disabled:opacity-50';

// Product's category / subcategory types do not resolve (types/product.d.ts): read the title explicitly.
const titleOf = (value: unknown): string | undefined => (value as { title?: string } | null | undefined)?.title;

const coverOf = (product: Product): string | undefined =>
  (product.photos?.find((p) => p.isCover) ?? product.photos?.[0])?.url;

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

interface CollectionProductsModalProps {
  /** The collection whose products are managed; null when closed. */
  collection: ProductCollection | null;
  onClose: () => void;
}

/**
 * The products of a collection: the current ones (removable), and an "Add" tab to search the catalog by text,
 * category and subcategory and add products one at a time.
 */
export const CollectionProductsModal: React.FC<CollectionProductsModalProps> = ({ collection, onClose }) => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('in');

  // Search criteria of the "Add" tab.
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [page, setPage] = useState(1);

  const collectionId = collection?.id;
  const { data: products = [], isLoading, isError } = useGetCollectionProducts(collectionId);
  const { data: categories = [] } = useGetCategories();
  const { data: found, isLoading: isSearching } = useGetAllProducts(page, {
    keyword: keyword || undefined,
    category: category || undefined,
    subCategory: subcategory || undefined,
  });
  const { mutate: addProduct, isPending: isAdding, variables: adding } = useAddCollectionProduct();
  const { mutate: removeProduct, isPending: isRemoving, variables: removing } = useRemoveCollectionProduct();

  useEffect(() => {
    setTab('in');
  }, [collectionId]);

  // Search as the admin types, once they pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      setKeyword(search.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const subcategories = useMemo(() => categories.find((c) => c.title === category)?.subcategories ?? [], [categories, category]);
  const inCollection = useMemo(() => new Set(products.map((p) => p.id)), [products]);
  const totalPages = Math.max(1, Math.ceil((found?.totalItems ?? 0) / PAGE_SIZE));

  // The add / remove answer is the updated list: show it at once, and refresh the counts of the collections page.
  const applyList = (list: CollectionProduct[]): void => {
    queryClient.setQueryData([GET_COLLECTION_PRODUCTS_QUERY_KEY, collectionId], list);
    void queryClient.invalidateQueries({ queryKey: GET_COLLECTIONS_QUERY_KEY });
  };

  const handleAdd = (product: Product): void => {
    if (collectionId === undefined) return;
    addProduct(
      { collectionId, productId: product.id },
      {
        onSuccess: (list) => {
          applyList(list);
          toast.success(t('collection_product_added', { title: product.title ?? '' }));
        },
        onError: (error: unknown) => {
          const code = (error as { error?: string })?.error;
          toast.error(t(code === 'product_already_in_collection' ? 'collection_product_already_in' : 'collection_product_add_failed'));
        },
      },
    );
  };

  const handleRemove = (product: CollectionProduct): void => {
    if (collectionId === undefined) return;
    removeProduct(
      { collectionId, productId: product.id },
      {
        onSuccess: (list) => {
          applyList(list);
          toast.success(t('collection_product_removed', { title: product.title ?? '' }));
        },
        onError: () => toast.error(t('collection_product_remove_failed')),
      },
    );
  };

  const tabClass = (active: boolean): string =>
    `px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
      active ? 'bg-[#004ac6] text-white' : 'text-[#565e74] dark:text-slate-300 hover:bg-[#eff4ff] dark:hover:bg-slate-800'
    }`;

  const renderCurrent = (): React.ReactNode => {
    if (isLoading) return <p className="p-4 text-sm text-[#565e74]">{t('collection_products_loading')}</p>;
    if (isError) return <p className="p-4 text-sm text-red-600">{t('collection_products_load_failed')}</p>;
    if (products.length === 0) {
      return (
        <div className="p-6 flex flex-col items-center gap-3 text-center">
          <Icon name="inventory" className="text-[28px] text-[#737686]" />
          <p className="text-sm text-[#565e74] dark:text-slate-400">{t('collection_products_empty')}</p>
          <button type="button" onClick={() => setTab('add')} className="px-4 py-2 bg-[#004ac6] text-white text-xs font-semibold rounded-lg">
            {t('collection_products_add_first')}
          </button>
        </div>
      );
    }
    return products.map((p) => (
      <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-[#e5eeff] dark:border-slate-700">
        <span className="w-6 text-center text-[11px] font-bold text-[#737686] tabular-nums">{p.position}</span>
        <Thumb src={p.coverImage} />
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white line-clamp-2">{p.title}</span>
          <span className="flex flex-wrap items-center gap-x-2 text-[11.5px] text-[#565e74] dark:text-slate-400">
            {p.actualPrice !== null && <span className="font-bold text-[#004ac6] dark:text-blue-400">{formatWithCurrency(p.actualPrice)}</span>}
            <span>{[p.category, p.subcategory].filter(Boolean).join(' › ')}</span>
            {!p.isAvailable && <span className="px-1.5 rounded bg-amber-100 text-amber-800 font-semibold">{t('collection_product_unavailable')}</span>}
          </span>
        </span>
        <button
          type="button"
          onClick={() => handleRemove(p)}
          disabled={isRemoving && removing?.productId === p.id}
          title={t('collection_product_remove')}
          aria-label={t('collection_product_remove')}
          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors disabled:opacity-50"
        >
          <Icon name="delete" className="text-[18px]" />
        </button>
      </div>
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
            placeholder={t('collection_search_placeholder')}
            aria-label={t('collection_search_placeholder')}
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
          aria-label={t('collection_filter_category')}
          className={selectClass}
        >
          <option value="">{t('collection_all_categories')}</option>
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
          aria-label={t('collection_filter_subcategory')}
          className={selectClass}
        >
          <option value="">{t('collection_all_subcategories')}</option>
          {subcategories.map((s) => (
            <option key={s.id} value={s.title}>{s.title}</option>
          ))}
        </select>
        <span className="self-center text-[11.5px] text-[#565e74] dark:text-slate-400 sm:text-right">
          {t('collection_search_results', { count: found?.totalItems ?? 0 })}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {isSearching && <p className="p-4 text-sm text-[#565e74]">{t('collection_search_loading')}</p>}
        {!isSearching && (found?.products ?? []).length === 0 && (
          <p className="p-4 text-sm text-[#565e74] dark:text-slate-400">{t('collection_search_empty')}</p>
        )}
        {(found?.products ?? []).map((product) => {
          const added = inCollection.has(product.id);
          const pending = isAdding && adding?.productId === product.id;
          return (
            <div key={product.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-[#e5eeff] dark:border-slate-700">
              <Thumb src={coverOf(product)} />
              <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white line-clamp-2">{product.title}</span>
                <span className="flex flex-wrap items-center gap-x-2 text-[11.5px] text-[#565e74] dark:text-slate-400">
                  {product.actualPrice !== undefined && (
                    <span className="font-bold text-[#004ac6] dark:text-blue-400">{formatWithCurrency(product.actualPrice)}</span>
                  )}
                  <span>{[titleOf(product.category), titleOf(product.subcategory)].filter(Boolean).join(' › ')}</span>
                </span>
              </span>
              <button
                type="button"
                onClick={() => handleAdd(product)}
                disabled={added || pending}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  added
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 cursor-default'
                    : 'bg-[#004ac6] text-white hover:bg-[#2563eb] disabled:opacity-60'
                }`}
              >
                <Icon name={added ? 'check' : 'add'} className="text-[16px]" />
                {t(added ? 'collection_product_in' : 'collection_product_add')}
              </button>
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            aria-label={t('collection_previous_page')}
            className="p-2 rounded-lg border border-[#e5eeff] dark:border-slate-700 disabled:opacity-40"
          >
            <Icon name="chevron_left" className="text-[18px]" />
          </button>
          <span className="text-xs font-semibold text-[#565e74] tabular-nums">{page} / {totalPages}</span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            aria-label={t('collection_next_page')}
            className="p-2 rounded-lg border border-[#e5eeff] dark:border-slate-700 disabled:opacity-40"
          >
            <Icon name="chevron_right" className="text-[18px]" />
          </button>
        </div>
      )}
    </>
  );

  return (
    <Dialog open={collection !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl w-[calc(100vw-24px)] max-h-[90vh] flex flex-col gap-4 bg-white dark:bg-[#131b2e] border-[#dce9ff] dark:border-slate-800 p-5 sm:p-6">
        <DialogHeader className="text-left">
          <div className="flex items-center gap-3 pr-6">
            <span className="w-3 h-10 rounded-full shrink-0" style={{ backgroundColor: collection?.color }} />
            <div className="min-w-0">
              <DialogTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white truncate">{collection?.title}</DialogTitle>
              <DialogDescription className="text-[12.5px] text-[#565e74] dark:text-slate-400">
                {t('collection_products_subtitle', { count: products.length })}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex gap-2" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'in'} onClick={() => setTab('in')} className={tabClass(tab === 'in')}>
            {t('collection_tab_products', { count: products.length })}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'add'} onClick={() => setTab('add')} className={tabClass(tab === 'add')}>
            {t('collection_tab_add')}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-1">{tab === 'in' ? renderCurrent() : renderSearch()}</div>
      </DialogContent>
    </Dialog>
  );
};
