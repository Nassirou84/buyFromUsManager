import React, { useEffect, useState } from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import useGetAllProducts from '@/api/product/get-all-products';
import { useGetDeals } from '@/api/deal/deals';
import useGetCollections from '@/api/collection/get-collections';
import type { HomeSliderItem, HomeSliderMode } from '@/types/home-slider';
import { collectionToItem, dealToItem, productToItem } from './slider-items';

const SEARCH_DELAY_MS = 400;

interface SliderItemPickerProps {
  mode: HomeSliderMode;
  pickedIds: number[];
  /** No more can be added (the slider is full). */
  full: boolean;
  onAdd: (item: HomeSliderItem) => void;
}

export const ItemThumb: React.FC<{ item: HomeSliderItem }> = ({ item }) => (
  <span
    className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-[#eff4ff] dark:bg-slate-800 flex items-center justify-center"
    style={item.type !== 'product' && item.color ? { backgroundColor: item.color } : undefined}
  >
    {item.imageUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={item.imageUrl} alt="" className="w-full h-full object-contain" />
    ) : (
      <Icon name="image" className="text-[18px] text-[#737686]" />
    )}
  </span>
);

/** What can be added to the slider in the current mode: searched products, the deal campaigns, or the collections. */
export const SliderItemPicker: React.FC<SliderItemPickerProps> = ({ mode, pickedIds, full, onAdd }) => {
  const { t } = useLocales();
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setKeyword(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const products = useGetAllProducts(1, { keyword: keyword || undefined });
  const deals = useGetDeals();
  const collections = useGetCollections();

  const query = mode === 'products' ? products : mode === 'deals' ? deals : collections;
  let candidates: HomeSliderItem[] = [];
  if (mode === 'products') candidates = (products.data?.products ?? []).map(productToItem);
  else if (mode === 'deals') candidates = (deals.data ?? []).map(dealToItem);
  else candidates = (collections.data ?? []).map(collectionToItem);

  return (
    <div className="flex flex-col gap-2">
      {mode === 'products' && (
        <div className="relative">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[16px] text-[#737686]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('home_slider_search_products')}
            aria-label={t('home_slider_search_products')}
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8f9ff] dark:bg-slate-800 border border-[#dce9ff] dark:border-slate-700 text-[12.5px] text-[#0b1c30] dark:text-white placeholder:text-[#737686] focus:outline-none focus:ring-1 focus:ring-[#004ac6]"
          />
        </div>
      )}

      <div className="max-h-80 overflow-y-auto rounded-xl border border-[#e5eeff] dark:border-slate-800 divide-y divide-[#f0f4ff] dark:divide-slate-800">
        {query.isLoading && <p className="p-4 text-[12px] text-[#565e74] dark:text-slate-400">{t('home_slider_loading')}</p>}
        {query.isError && <p className="p-4 text-[12px] text-red-600">{t('home_slider_picker_failed')}</p>}
        {!query.isLoading && !query.isError && candidates.length === 0 && (
          <p className="p-4 text-[12px] text-[#565e74] dark:text-slate-400">{t(`home_slider_none_${mode}`)}</p>
        )}
        {candidates.map((item) => {
          const picked = pickedIds.includes(item.id);
          return (
            <div key={item.id} className="flex items-center gap-3 p-2.5">
              <ItemThumb item={item} />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-[#0b1c30] dark:text-white truncate">{item.title}</p>
                {item.hiddenReason && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400">{t(`home_slider_hidden_${item.hiddenReason}`)}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onAdd(item)}
                disabled={picked || full}
                aria-label={`${t('home_slider_add')} ${item.title ?? ''}`}
                className="shrink-0 px-2.5 h-7 rounded-md text-[11.5px] font-semibold border border-[#004ac6]/30 text-[#004ac6] dark:text-blue-300 hover:bg-[#eff4ff] dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {t(picked ? 'home_slider_added' : 'home_slider_add')}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
