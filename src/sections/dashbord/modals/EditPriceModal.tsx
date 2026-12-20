import useLocales from '@/locales/use-locales';
import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/lucide-icon';
import type { Product } from '@/types/product';
import { getCoverPhotoUrl } from '@/utils/cover-photo';
import scrapeProductUrl from '@/api/product/scrape-product-url';
import { calculateRetailPrice } from '@/utils/flot-pricing';
import { PricingBreakdown } from '@/sections/dashbord/components/common/PricingBreakdown';

interface EditPriceModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  /** newSourceCost is only given when the source cost was changed (typed or scraped). */
  onSave: (id: string, newRetailPrice: number, newSourceCost?: number) => void;
}

const roundCents = (value: number): number => Math.round(value * 100) / 100;

/** The price from a scrape result, or null when it has none. Everything else in the result is ignored. */
const scrapedPrice = (data: unknown): number | null => {
  const price = Number((data as { usdPrice?: unknown } | null)?.usdPrice);
  return Number.isFinite(price) && price > 0 ? roundCents(price) : null;
};

export const EditPriceModal: React.FC<EditPriceModalProps> = ({
  product,
  isOpen,
  onClose,
  onSave,
}) => {
  const { t } = useLocales();

  const [retailPrice, setRetailPrice] = useState(product?.fullPrice ?? 0);
  // Source cost (usdPrice): editable, or filled from a fresh scrape of the source listing.
  const [sourceCost, setSourceCost] = useState<number>(product?.usdPrice ?? Number.NaN);
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeMessage, setScrapeMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  // A scrape can outlive the modal; its result is then dropped.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  if (!isOpen || !product) return null;

  // Host of the source listing, for the link; null when there is no valid http(s) URL.
  const sourceHost = ((): string | null => {
    try {
      const url = new URL(product.scrappingUrl ?? '');
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.hostname.replace(/^www\./, '') : null;
    } catch {
      return null;
    }
  })();

  const sourceCostIsValid = Number.isFinite(sourceCost) && sourceCost > 0;
  const markup = sourceCostIsValid ? ((retailPrice - sourceCost) / sourceCost) * 100 : 0;
  const margin = retailPrice && sourceCostIsValid ? ((retailPrice - sourceCost) / retailPrice) * 100 : 0;
  const sourceCostChanged = sourceCostIsValid && sourceCost !== product.usdPrice;

  // New source cost (typed or scraped): the retail price is recalculated with the pricing method.
  // Opening the modal does not reprice: the product keeps its current retail price until the cost changes.
  const changeSourceCost = (next: number): void => {
    setSourceCost(next);
    const nextPricing = calculateRetailPrice(next);
    if (nextPricing) setRetailPrice(nextPricing.retail);
  };

  const handleScrape = async (): Promise<void> => {
    if (!product.scrappingUrl || isScraping) return;
    setIsScraping(true);
    setScrapeMessage(null);
    try {
      const price = scrapedPrice(await scrapeProductUrl(product.scrappingUrl));
      if (!mounted.current) return;
      if (price === null) {
        setScrapeMessage({ tone: 'error', text: t('scrape_price_not_found') });
      } else {
        changeSourceCost(price);
        setScrapeMessage({
          tone: 'ok',
          text: t('scrape_price_found', { value: price.toFixed(2), previous: product.usdPrice?.toFixed(2) ?? '—' }),
        });
      }
    } catch {
      if (mounted.current) setScrapeMessage({ tone: 'error', text: t('scrape_price_failed') });
    } finally {
      if (mounted.current) setIsScraping(false);
    }
  };

  const handleSave = (): void => {
    if (!product || !product.uid || !sourceCostIsValid || isScraping) return;
    onSave(product.uid, retailPrice, sourceCostChanged ? sourceCost : undefined);
  };

  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#131b2e] rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#004ac6] flex items-center justify-center">
              <Icon name="price_change" className="text-[18px]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0b1c30] dark:text-white">
                {t('edit_product_price_markup')}
              </h3>
              <p className="text-[11px] text-[#565e74] dark:text-slate-400">
                {product.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-600"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>

        <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
          <img
            src={getCoverPhotoUrl(product) ?? ''}
            alt={product.title}
            className="w-12 h-12 rounded object-cover border border-slate-200"
          />
          <div className="text-xs min-w-0">
            <div className="font-semibold text-slate-900 dark:text-white">{product.title}</div>
            <div className="text-slate-500 font-mono">{t('source_cost', { value: product.usdPrice?.toFixed(2) })}</div>
            {sourceHost && (
              <a
                href={product.scrappingUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={product.scrappingUrl}
                className="mt-0.5 inline-flex items-center gap-1 max-w-full font-semibold text-[#004ac6] dark:text-blue-400 hover:underline"
              >
                <span className="truncate">{t('open_source_listing', { host: sourceHost })}</span>
                <Icon name="open_in_new" className="text-[13px] shrink-0" />
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-price-source-cost" className="text-xs font-bold text-slate-700 dark:text-slate-300">
            {t('source_cost_label')}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="edit-price-source-cost"
              type="number"
              step="0.01"
              min="0"
              value={Number.isNaN(sourceCost) ? '' : sourceCost}
              onChange={(e) => {
                changeSourceCost(e.target.value === '' ? Number.NaN : Number(e.target.value));
                setScrapeMessage(null);
              }}
              disabled={isScraping}
              className="flex-1 min-w-0 h-10 px-3 bg-[#eff4ff] dark:bg-slate-800 text-[#0b1c30] dark:text-white font-bold text-base rounded-lg border border-transparent focus:border-[#004ac6] focus:outline-none disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => void handleScrape()}
              disabled={!product.scrappingUrl || isScraping}
              title={product.scrappingUrl ? t('scrape_price_hint') : t('scrape_price_no_url')}
              className="flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#c3c6d7] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0b1c30] dark:text-white text-xs font-semibold hover:bg-[#eff4ff] dark:hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <Icon name={isScraping ? 'progress_activity' : 'scrape'} className={`text-[16px] ${isScraping ? 'animate-spin' : ''}`} />
              {t(isScraping ? 'scrape_price_scraping' : 'scrape_price_btn')}
            </button>
          </div>
          {!sourceCostIsValid && <span className="text-[11px] text-[#ba1a1a] dark:text-red-400">{t('source_cost_invalid')}</span>}
          {!product.scrappingUrl && <span className="text-[11px] text-slate-500">{t('scrape_price_no_url')}</span>}
          {scrapeMessage && (
            <span
              role="status"
              className={`text-[11px] ${scrapeMessage.tone === 'ok' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#ba1a1a] dark:text-red-400'}`}
            >
              {scrapeMessage.text}
            </span>
          )}
        </div>

        <PricingBreakdown sourceCost={sourceCost} retailPrice={retailPrice} onApply={setRetailPrice} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-price-retail" className="text-xs font-bold text-slate-700 dark:text-slate-300">
            {t('retail_price_usd')}
          </label>
          <input
            id="edit-price-retail"
            type="number"
            step="1"
            value={retailPrice}
            onChange={(e) => setRetailPrice(Math.max(1, Number(e.target.value)))}
            className="h-10 px-3 bg-[#eff4ff] dark:bg-slate-800 text-[#0b1c30] dark:text-white font-bold text-base rounded-lg border border-transparent focus:border-[#004ac6] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs bg-blue-50 dark:bg-blue-950/40 p-3 rounded-lg border border-blue-100 dark:border-blue-900">
          <div>
            <span className="text-slate-500 block">{t('markup_colon')}</span>
            <span className="font-bold text-blue-700 dark:text-blue-300 font-mono">
              +{markup.toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">{t('gross_margin_colon')}</span>
            <span className="font-bold text-blue-700 dark:text-blue-300 font-mono">
              {margin.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!sourceCostIsValid || isScraping}
            className="px-4 py-2 bg-[#004ac6] hover:bg-[#003ea8] text-white text-xs font-semibold rounded-lg shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {t('update_retail_price')}
          </button>
        </div>
      </div>
    </div>
  );
};
