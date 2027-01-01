import React from 'react';
import useLocales from '@/locales/use-locales';
import { calculateRetailPrice } from '@/utils/flot-pricing';

export interface VariantPriceRow {
  id: string;
  title: string;
  /** Final (retail) price. */
  price: number;
  /** NaN when unknown. */
  sourcePrice: number;
  /** The source's own id (an ASIN), when known. */
  sourceId?: string;
}

interface EditPriceVariantsProps {
  rows: VariantPriceRow[];
  disabled: boolean;
  onChange: (rows: VariantPriceRow[]) => void;
}

/** A variant with its new source cost, and the final price the pricing method gives for it. */
export const withSourcePrice = (row: VariantPriceRow, sourcePrice: number): VariantPriceRow => ({
  ...row,
  sourcePrice,
  price: calculateRetailPrice(sourcePrice)?.retail ?? row.price,
});

const INPUT_CLASS =
  'w-full h-9 px-2.5 bg-[#eff4ff] dark:bg-slate-800 text-[#0b1c30] dark:text-white font-bold text-sm rounded-lg border border-transparent focus:border-[#004ac6] focus:outline-none disabled:opacity-60';

export const EditPriceVariants: React.FC<EditPriceVariantsProps> = ({ rows, disabled, onChange }) => {
  const { t } = useLocales();
  const update = (id: string, next: VariantPriceRow): void => onChange(rows.map((r) => (r.id === id ? next : r)));

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{t('variants')}</span>
      <ul className="flex flex-col gap-2">
        {rows.map((row) => {
          const pricing = calculateRetailPrice(row.sourcePrice);
          return (
            <li key={row.id} className="p-3 rounded-lg border border-slate-100 dark:border-slate-700 flex flex-col gap-2">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_9rem_9rem] gap-2 sm:items-end">
                <span className="text-sm font-semibold text-slate-900 dark:text-white self-center">{row.title}</span>
                <label className="flex flex-col gap-1 text-[11px] text-slate-500">
                  {t('source_cost_label')}
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    aria-label={`${row.title} ${t('source_cost_label')}`}
                    value={Number.isNaN(row.sourcePrice) ? '' : row.sourcePrice}
                    onChange={(e) => update(row.id, withSourcePrice(row, e.target.value === '' ? Number.NaN : Number(e.target.value)))}
                    disabled={disabled}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-slate-500">
                  {t('variant_price')}
                  <input
                    type="number"
                    step="1"
                    min="0"
                    aria-label={`${row.title} ${t('variant_price')}`}
                    value={row.price}
                    onChange={(e) => update(row.id, { ...row, price: Math.max(0, Number(e.target.value)) })}
                    disabled={disabled}
                    className={INPUT_CLASS}
                  />
                </label>
              </div>
              {pricing && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>{t('pricing_method_source')} ${pricing.sourceCost.toFixed(2)}</span>
                  <span>{t('pricing_method_llc')} +${pricing.llcFee.toFixed(2)}</span>
                  <span>{t('pricing_method_duties')} +${pricing.duties.toFixed(2)}</span>
                  <span>{t('pricing_method_margin')} +${pricing.margin.toFixed(2)}</span>
                  <span>{t('pricing_method_vat')} +${pricing.vat.toFixed(2)}</span>
                  <span>{t('pricing_method_payment_fee')} +${pricing.paymentFee.toFixed(2)}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">→ {t('variant_final_cost', { value: pricing.retail })}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
