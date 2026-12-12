'use client';

import React, { useEffect, useState } from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatWithCurrency } from '@/utils/lodash';
import { ProductThumb } from '@/sections/returns-rmas/components';
import type { InventoryEntry, InventoryProduct } from '@/api/inventory/get-inventory';
import { InventorySource } from './InventorySource';

export interface QuantityPromptValues {
  quantity: number;
  isAvailable: boolean;
  canBeResold: boolean;
}

export interface InventoryQuantityPromptProps {
  open: boolean;
  onClose: () => void;
  product: InventoryProduct | null;
  /** The entry being updated. Without one the prompt adds a new entry for the product. */
  entry?: InventoryEntry | null;
  serialNumber?: string | null;
  /** The order the scanned unit was sold in, when the serial number matched a sold unit. */
  orderUid?: string | null;
  /** Shown above the product, e.g. "This serial number is already in stock". */
  notice?: string;
  /** Starting quantity when adding (when updating it starts from the entry's quantity). */
  initialQuantity?: number;
  isPending: boolean;
  onConfirm: (values: QuantityPromptValues) => void;
}

const FIELD_LABEL = 'text-[11px] uppercase tracking-wider font-bold text-[#565e74] dark:text-slate-400';
const STEP_BUTTON =
  'w-10 h-10 flex items-center justify-center rounded-lg border border-[#c3c6d7] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0b1c30] dark:text-white hover:bg-[#eff4ff] dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors';

/** A number with − / + buttons. `min` is 1 when adding and 0 when updating (0 = none left). */
export const QuantityStepper: React.FC<{ value: number; min: number; onChange: (value: number) => void; label: string }> = ({
  value,
  min,
  onChange,
  label,
}) => (
  <div className="flex items-center gap-2">
    <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className={STEP_BUTTON} aria-label="-">
      <span className="text-[18px] font-bold leading-none">−</span>
    </button>
    <input
      type="number"
      inputMode="numeric"
      min={min}
      value={Number.isNaN(value) ? '' : value}
      onChange={(e) => onChange(e.target.value === '' ? Number.NaN : Math.floor(Number(e.target.value)))}
      aria-label={label}
      className="w-24 h-10 text-center rounded-lg border border-[#c3c6d7] dark:border-slate-600 bg-white dark:bg-slate-900 text-[15px] font-bold text-[#0b1c30] dark:text-white tabular-nums focus:outline-hidden focus:ring-2 focus:ring-[#2563eb]"
    />
    <button type="button" onClick={() => onChange((Number.isNaN(value) ? min : value) + 1)} className={STEP_BUTTON} aria-label="+">
      <Icon name="add" className="text-[18px]" />
    </button>
  </div>
);

/** Two switches shared by the add form and the prompt. */
export const InventoryFlags: React.FC<{
  isAvailable: boolean;
  canBeResold: boolean;
  onChange: (flags: { isAvailable: boolean; canBeResold: boolean }) => void;
}> = ({ isAvailable, canBeResold, onChange }) => {
  const { t } = useLocales();
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-start gap-2.5 text-[13px] text-[#0b1c30] dark:text-white cursor-pointer">
        <input
          type="checkbox"
          checked={isAvailable}
          onChange={(e) => onChange({ isAvailable: e.target.checked, canBeResold })}
          className="mt-0.5 w-4 h-4 accent-[#004ac6]"
        />
        <span className="flex flex-col">
          <span className="font-semibold">{t('inventory_flag_available')}</span>
          <span className="text-[11.5px] text-[#565e74] dark:text-slate-400">{t('inventory_flag_available_hint')}</span>
        </span>
      </label>
      <label className="flex items-start gap-2.5 text-[13px] text-[#0b1c30] dark:text-white cursor-pointer">
        <input
          type="checkbox"
          checked={canBeResold}
          onChange={(e) => onChange({ isAvailable, canBeResold: e.target.checked })}
          className="mt-0.5 w-4 h-4 accent-[#004ac6]"
        />
        <span className="flex flex-col">
          <span className="font-semibold">{t('inventory_flag_resellable')}</span>
          <span className="text-[11.5px] text-[#565e74] dark:text-slate-400">{t('inventory_flag_resellable_hint')}</span>
        </span>
      </label>
    </div>
  );
};

/**
 * Shows one product and sets its quantity. Opened when a scanned serial number matches a product (an entry
 * already in stock is updated, a sold unit is added back), when adding hits a serial number already in stock,
 * and from the Edit button of a row.
 */
export const InventoryQuantityPrompt: React.FC<InventoryQuantityPromptProps> = ({
  open,
  onClose,
  product,
  entry,
  serialNumber,
  orderUid,
  notice,
  initialQuantity = 1,
  isPending,
  onConfirm,
}) => {
  const { t } = useLocales();
  const isUpdate = Boolean(entry);
  const [quantity, setQuantity] = useState(1);
  const [flags, setFlags] = useState({ isAvailable: true, canBeResold: true });

  useEffect(() => {
    if (!open) return;
    setQuantity(entry ? entry.quantity : Math.max(1, initialQuantity));
    setFlags({
      isAvailable: entry ? entry.isAvailable : true,
      canBeResold: entry ? entry.canBeResold !== false : true,
    });
  }, [open, entry, initialQuantity]);

  const min = isUpdate ? 0 : 1;
  const isValid = Number.isInteger(quantity) && quantity >= min;
  const title = product?.title || t('inventory_untitled_product');
  const difference = entry && isValid ? quantity - entry.quantity : 0;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isPending && onClose()}>
      <DialogContent className="max-w-md w-[calc(100vw-24px)] flex flex-col gap-4 bg-white dark:bg-[#131b2e] border-[#dce9ff] dark:border-slate-800 p-5 sm:p-6">
        <DialogHeader className="text-left">
          <DialogTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white">
            {t(isUpdate ? 'inventory_prompt_update_title' : 'inventory_prompt_add_title')}
          </DialogTitle>
          <DialogDescription className="text-[12.5px] text-[#565e74] dark:text-slate-400">
            {notice ?? t(isUpdate ? 'inventory_prompt_update_desc' : 'inventory_prompt_add_desc')}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-3 p-3 rounded-xl border border-[#e5eeff] dark:border-slate-700 bg-[#f8f9ff] dark:bg-[#0b1326]">
          <ProductThumb src={product?.coverImage ?? undefined} alt={title} className="w-16 h-16 rounded-lg" />
          <div className="flex flex-col min-w-0 gap-1">
            <span className="text-[14px] font-bold text-[#0b1c30] dark:text-white line-clamp-2">{title}</span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#565e74] dark:text-slate-400">
              {typeof product?.actualPrice === 'number' && (
                <span className="font-bold text-[#004ac6] dark:text-blue-400">{formatWithCurrency(product.actualPrice)}</span>
              )}
              {product?.uid && <span className="font-mono">{product.uid}</span>}
            </span>
            {serialNumber && (
              <span className="self-start px-1.5 py-0.5 rounded bg-[#e5eeff] dark:bg-slate-700 text-[11px] font-mono text-[#0b1c30] dark:text-white break-all">
                {t('inventory_serial_short', { serial: serialNumber })}
              </span>
            )}
            {orderUid && !entry && (
              <span className="text-[11.5px] text-[#565e74] dark:text-slate-400">{t('inventory_prompt_sold_in', { order: orderUid })}</span>
            )}
          </div>
        </div>

        {entry && (
          <div className="flex flex-col gap-1">
            <span className={FIELD_LABEL}>{t('inventory_col_source')}</span>
            <InventorySource entry={entry} />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL}>{t(isUpdate ? 'inventory_new_quantity' : 'inventory_quantity')}</span>
          <div className="flex items-center gap-3 flex-wrap">
            <QuantityStepper value={quantity} min={min} onChange={setQuantity} label={t('inventory_quantity')} />
            {entry && (
              <span className="text-[12px] text-[#565e74] dark:text-slate-400">
                {t('inventory_current_quantity', { count: entry.quantity })}
                {difference !== 0 && (
                  <span className={`ml-1.5 font-semibold ${difference > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#ba1a1a] dark:text-red-400'}`}>
                    {difference > 0 ? `+${difference}` : difference}
                  </span>
                )}
              </span>
            )}
          </div>
          {!isValid && <span className="text-[11.5px] text-[#ba1a1a] dark:text-red-400">{t(isUpdate ? 'inventory_quantity_min_zero' : 'inventory_quantity_min_one')}</span>}
        </div>

        <InventoryFlags isAvailable={flags.isAvailable} canBeResold={flags.canBeResold} onChange={setFlags} />

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="px-4 h-10 rounded-lg bg-[#eff4ff] dark:bg-slate-800 text-[#0b1c30] dark:text-white hover:bg-[#dae2fd] dark:hover:bg-slate-700 text-[13px] font-medium transition-colors disabled:opacity-60"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={() => onConfirm({ quantity, ...flags })}
            disabled={!isValid || isPending}
            className="flex items-center gap-1.5 px-4 h-10 rounded-lg bg-[#004ac6] hover:bg-[#2563eb] text-white text-[13px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Icon name={isPending ? 'progress_activity' : isUpdate ? 'check' : 'add'} className={`text-[16px] ${isPending ? 'animate-spin' : ''}`} />
            {t(isUpdate ? 'inventory_update_btn' : 'inventory_add_btn')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
