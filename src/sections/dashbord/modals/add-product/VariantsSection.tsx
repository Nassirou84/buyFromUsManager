import React, { useRef, useState } from 'react';
import { calculateRetailPrice } from '@/utils/flot-pricing';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ProductVariant } from '../../types';
import { ADD_LINK_CLASS, EMPTY_CLASS, REMOVE_BTN_CLASS, SECTION_CLASS, SECTION_TITLE_CLASS } from './constants';
import { QuickPolishToggle } from './QuickPolishToggle';

interface VariantsSectionProps {
  variants: ProductVariant[];
  defaultPrice: number;
  sourceCost: number;
  className?: string;
  onChange: (variants: ProductVariant[]) => void;
  /** Variants whose image is still being polished by the AI: shown with a spinner, not editable yet. */
  polishingIds?: string[];
  /** Variants whose image the AI could not edit: flagged with an error badge (the original is kept). */
  failedIds?: string[];
  /** Urls of images the AI already polished: marked, and skipped by "Polish all". */
  polishedUrls?: string[];
  /** Polishes one variant's image with the AI (also used to retry a flagged one). Without it, no polish buttons show. */
  onPolishImage?: (variant: ProductVariant) => void;
  /** Polishes the image of every variant not polished yet. */
  onPolishAll?: (variants: ProductVariant[]) => void;
  quickPolish?: boolean;
  onQuickPolishChange?: (quick: boolean) => void;
}

const newId = () => `var-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

export const VariantsSection: React.FC<VariantsSectionProps> = ({
  variants,
  defaultPrice,
  sourceCost,
  className = '',
  onChange,
  polishingIds = [],
  failedIds = [],
  polishedUrls = [],
  onPolishImage,
  onPolishAll,
  quickPolish = false,
  onQuickPolishChange,
}) => {
  const { t } = useLocales();
  const fileRef = useRef<HTMLInputElement>(null);
  const imageTarget = useRef<string | null>(null);
  const [confirmRemoveWithoutImage, setConfirmRemoveWithoutImage] = useState(false);

  const update = (id: string, patch: Partial<ProductVariant>) =>
    onChange(variants.map((v) => (v.id === id ? { ...v, ...patch } : v)));

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const id = imageTarget.current;
    e.target.value = '';
    if (!file || !id) return;
    const previous = variants.find((v) => v.id === id)?.image;
    if (previous?.startsWith('blob:')) URL.revokeObjectURL(previous);
    update(id, { image: URL.createObjectURL(file), imageFile: file });
  };

  const clearImage = (id: string) => {
    const previous = variants.find((v) => v.id === id)?.image;
    if (previous?.startsWith('blob:')) URL.revokeObjectURL(previous);
    update(id, { image: '', imageFile: undefined });
  };

  // Variants "Polish all" would send: with an image, not polished yet and not being polished.
  const unpolished = variants.filter((v) => v.image && !polishedUrls.includes(v.image) && !polishingIds.includes(v.id));

  const handleClearAll = () => {
    variants.forEach((v) => {
      if (v.image?.startsWith('blob:')) URL.revokeObjectURL(v.image);
    });
    onChange([]);
  };

  // Variants with no picture, which "Remove without picture" drops.
  const withoutImage = variants.filter((v) => !v.image);

  // Price each variant with the Flot pricing method from its source cost: its own when the scrape gave one,
  // else the product's. Never from `price`, which is already a final price.
  const costOf = (v: ProductVariant): number => (v.sourcePrice && v.sourcePrice > 0 ? v.sourcePrice : sourceCost);
  const canRecalculate = variants.some((v) => calculateRetailPrice(costOf(v)));
  const handleRecalculatePrices = () => {
    onChange(variants.map((v) => {
      const pricing = calculateRetailPrice(costOf(v));
      return pricing ? { ...v, price: pricing.retail } : v;
    }));
  };

  return (
    <section className={`${SECTION_CLASS} ${className}`}>
      <div className="flex items-center justify-between">
        <span className={SECTION_TITLE_CLASS}>
          {t('variants')} ({variants.length})
        </span>
        <div className="flex items-center gap-3">
          {onQuickPolishChange && <QuickPolishToggle checked={quickPolish} onChange={onQuickPolishChange} />}
          {onPolishAll && variants.some((v) => v.image) && (
            <button
              type="button"
              onClick={() => onPolishAll(unpolished)}
              disabled={unpolished.length === 0}
              className={`${ADD_LINK_CLASS} flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline`}
            >
              <Icon name="auto_awesome" className="text-[15px]" />
              {t('image_polish_all')}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onChange([...variants, { id: newId(), title: '', price: calculateRetailPrice(sourceCost)?.retail ?? defaultPrice, image: '' }])
            }
            className={ADD_LINK_CLASS}
          >
            + {t('add_variant')}
          </button>
          {withoutImage.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmRemoveWithoutImage(true)}
              className="text-[13px] font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
            >
              {t('remove_variants_without_image')} ({withoutImage.length})
            </button>
          )}
          {variants.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-[13px] font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
            >
              {t('clear_all_variants')}
            </button>
          )}
        </div>
      </div>
      <input type="file" accept="image/*" ref={fileRef} onChange={handleImage} className="hidden" />
      <AlertDialog open={confirmRemoveWithoutImage} onOpenChange={setConfirmRemoveWithoutImage}>
        <AlertDialogContent className="max-w-md bg-white dark:bg-[#131b2e] border-[#e5eeff] dark:border-gray-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[16px] text-[#0b1c30] dark:text-white">
              {t('remove_variants_without_image_title', { count: withoutImage.length })}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] text-[#565e74] dark:text-gray-400">
              {t('remove_variants_without_image_message')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-[13px]">{t('cancel')}</AlertDialogCancel>
            <button
              type="button"
              onClick={() => {
                onChange(variants.filter((v) => v.image));
                setConfirmRemoveWithoutImage(false);
              }}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-[13px] rounded-md shadow-sm transition-colors font-semibold"
            >
              {t('remove_variants_without_image_confirm')}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {variants.length === 0 && <p className={EMPTY_CLASS}>{t('no_variants_yet')}</p>}
      {variants.map((v) => (
        <div
          key={v.id}
          className="flex items-start gap-3 p-2.5 bg-[#f8f9ff] dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700"
        >
          <div className="relative w-16 h-16 flex-shrink-0">
            {polishingIds.includes(v.id) && (
              <span
                role="status"
                aria-label={t('variant_image_polishing')}
                title={t('variant_image_polishing')}
                className="absolute inset-0 z-10 rounded-lg bg-white/70 dark:bg-slate-900/70 flex items-center justify-center"
              >
                <Icon name="progress_activity" className="text-[20px] text-[#004ac6] dark:text-blue-300 animate-spin" />
              </span>
            )}
            <button
              type="button"
              disabled={polishingIds.includes(v.id)}
              onClick={() => {
                imageTarget.current = v.id;
                fileRef.current?.click();
              }}
              aria-label={t('upload_variant_image')}
              className="w-full h-full rounded-lg overflow-hidden border border-dashed border-[#c3c6d7] dark:border-slate-600 bg-white dark:bg-slate-900 flex items-center justify-center text-[#737686] cursor-pointer"
            >
              {v.image ? (
                <img src={v.image} alt={v.title} className="w-full h-full object-cover" />
              ) : (
                <Icon name="upload_file" className="text-[22px]" />
              )}
            </button>
            {v.image && failedIds.includes(v.id) && !polishingIds.includes(v.id) && (
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-10 h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center gap-0.5 shadow-sm whitespace-nowrap">
                <span role="img" aria-label={t('image_polish_failed')} title={t('image_polish_failed')} className="flex items-center gap-0.5">
                  <Icon name="error" className="text-[10px]" />
                  {t('image_polish_failed_short')}
                </span>
                {onPolishImage && (
                  <button
                    type="button"
                    onClick={() => onPolishImage(v)}
                    aria-label={t('image_polish_retry')}
                    title={t('image_polish_retry')}
                    className="-mr-0.5 w-3.5 h-3.5 rounded-full bg-white/25 hover:bg-white/40 flex items-center justify-center cursor-pointer"
                  >
                    <Icon name="refresh" className="text-[9px]" />
                  </button>
                )}
              </span>
            )}
            {onPolishImage && v.image && !polishingIds.includes(v.id) && !failedIds.includes(v.id) && (
              polishedUrls.includes(v.image) ? (
                <span
                  role="img"
                  aria-label={t('image_polished')}
                  title={t('image_polished')}
                  className="absolute -bottom-1.5 -right-1.5 z-10 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm"
                >
                  <Icon name="check" className="text-[12px]" />
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onPolishImage(v)}
                  aria-label={t('image_polish')}
                  title={t('image_polish')}
                  className="absolute -bottom-1.5 -right-1.5 z-10 w-5 h-5 rounded-full bg-white dark:bg-slate-900 border border-[#c3c6d7] dark:border-slate-600 text-[#004ac6] dark:text-blue-300 flex items-center justify-center shadow-sm hover:bg-[#eff4ff] cursor-pointer"
                >
                  <Icon name="auto_awesome" className="text-[12px]" />
                </button>
              )
            )}
            {v.image && !polishingIds.includes(v.id) && (
              <button
                type="button"
                onClick={() => clearImage(v.id)}
                aria-label={t('remove_variant_image')}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow-sm hover:bg-red-700 cursor-pointer"
              >
                <Icon name="close" className="text-[12px]" />
              </button>
            )}
          </div>
          <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Input
              containerClassName="sm:col-span-2 mb-0"
              label={t('variant_title')}
              value={v.title}
              onChange={(e) => update(v.id, { title: e.target.value })}
              placeholder={t('variant_title_placeholder')}
            />
            <Input
              containerClassName="mb-0"
              label={t('variant_price')}
              type="number"
              min="0"
              step="1"
              value={v.price}
              onChange={(e) => update(v.id, { price: Number(e.target.value) })}
            />
            {calculateRetailPrice(costOf(v)) && (
              <p className="sm:col-span-3 flex items-center gap-1.5 text-[12px] text-[#565e74] dark:text-slate-400">
                <span>{t('variant_source_cost', { value: costOf(v).toFixed(2) })}</span>
                <Icon name="arrow_forward" className="text-[14px]" />
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {t('variant_final_cost', { value: calculateRetailPrice(costOf(v))?.retail })}
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label={t('remove')}
            onClick={() => onChange(variants.filter((x) => x.id !== v.id))}
            className={`${REMOVE_BTN_CLASS} mt-1`}
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>
      ))}
      {variants.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[14px] font-bold text-[#737686] dark:text-slate-400">
            {t('product_price_note', { price: defaultPrice })}
          </p>
          <button
            type="button"
            onClick={handleRecalculatePrices}
            disabled={!canRecalculate}
            className="flex items-center gap-1.5 text-[13px] font-bold text-[#004ac6] dark:text-blue-400 hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:no-underline"
          >
            <Icon name="autorenew" className="text-[16px]" />
            {t('recalculate_variant_prices')}
          </button>
        </div>
      )}
    </section>
  );
};
