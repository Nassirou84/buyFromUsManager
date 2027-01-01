import React from 'react';
import useLocales from '@/locales/use-locales';
import { calculateRetailPrice } from '@/utils/flot-pricing';

interface PricingBreakdownProps {
  sourceCost: number;
  /** The retail price currently in the form, to offer the formula price when they differ. */
  retailPrice: number;
  /** Sets the retail price to the formula price. */
  onApply: (retail: number) => void;
}

/**
 * The Flot pricing method applied to a source cost: each part (LLC fee, duties, margin, VAT, payment fees) and the retail price,
 * with a button to use that price when the form holds another one. Renders nothing without a valid cost.
 */
export const PricingBreakdown: React.FC<PricingBreakdownProps> = ({ sourceCost, retailPrice, onApply }) => {
  const { t } = useLocales();
  const pricing = calculateRetailPrice(sourceCost);
  if (!pricing) return null;

  return (
    <div className="flex flex-col gap-1 p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-[11.5px]">
      <span className="text-[10.5px] uppercase tracking-wider font-bold text-slate-500 dark:text-slate-400">{t('pricing_method_title')}</span>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 font-mono text-slate-700 dark:text-slate-300">
        <dt className="font-sans">{t('pricing_method_source')}</dt>
        <dd className="text-right">${pricing.sourceCost.toFixed(2)}</dd>
        <dt className="font-sans">{t('pricing_method_llc')}</dt>
        <dd className="text-right">+${pricing.llcFee.toFixed(2)}</dd>
        <dt className="font-sans">{t('pricing_method_duties')}</dt>
        <dd className="text-right">+${pricing.duties.toFixed(2)}</dd>
        <dt className="font-sans">{t('pricing_method_margin')}</dt>
        <dd className="text-right">+${pricing.margin.toFixed(2)}</dd>
        <dt className="font-sans">{t('pricing_method_vat')}</dt>
        <dd className="text-right">+${pricing.vat.toFixed(2)}</dd>
        <dt className="font-sans">{t('pricing_method_payment_fee')}</dt>
        <dd className="text-right">+${pricing.paymentFee.toFixed(2)}</dd>
        <dt className="font-sans font-bold text-[#0b1c30] dark:text-white">{t('pricing_method_retail')}</dt>
        <dd className="text-right font-bold text-[#0b1c30] dark:text-white">
          ${pricing.retail} <span className="font-normal text-slate-500">(${pricing.exactRetail.toFixed(2)})</span>
        </dd>
      </dl>
      {retailPrice !== pricing.retail && (
        <button
          type="button"
          onClick={() => onApply(pricing.retail)}
          className="self-start mt-1 text-[11.5px] font-semibold text-[#004ac6] dark:text-blue-400 hover:underline"
        >
          {t('pricing_method_apply', { value: pricing.retail })}
        </button>
      )}
    </div>
  );
};
