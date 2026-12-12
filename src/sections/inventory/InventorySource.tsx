'use client';

import React from 'react';
import Link from 'next/link';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import type { InventoryEntry } from '@/api/inventory/get-inventory';

const SOURCE_STYLES: Record<string, { labelKey: string; icon: string; className: string }> = {
  stock: {
    labelKey: 'inventory_source_stock',
    icon: 'inventory',
    className: 'bg-[#dae2fd] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300',
  },
  return: {
    labelKey: 'inventory_source_return',
    icon: 'assignment_return',
    className: 'bg-[#ffdbcd] dark:bg-amber-900/40 text-[#943700] dark:text-amber-300',
  },
  sale: {
    labelKey: 'inventory_source_sale',
    icon: 'shopping_bag',
    className: 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300',
  },
};

// Conditions graded at return inspection; labels shared with the returns screens.
const CONDITION_KEYS: Record<string, string> = {
  grade_a: 'rma_cond_a',
  grade_b: 'rma_cond_b',
  grade_c: 'rma_cond_c',
  unsellable: 'rma_cond_c',
};

/** Where an entry came from: a badge, then the details of that source (RMA and order, or the admin who added it). */
export const InventorySource: React.FC<{ entry: InventoryEntry }> = ({ entry }) => {
  const { t } = useLocales();
  const { source } = entry;
  const style = SOURCE_STYLES[source.type] ?? {
    labelKey: '',
    icon: 'help_outline',
    className: 'bg-[#e5eeff] dark:bg-slate-700 text-[#0b1c30] dark:text-white',
  };
  const addedBy = source.addedBy?.fullName || source.addedBy?.email;
  const conditionKey = source.itemCondition ? CONDITION_KEYS[source.itemCondition] : undefined;

  return (
    <div className="flex flex-col items-start gap-1 min-w-0">
      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${style.className}`}>
        <Icon name={style.icon} className="text-[13px]" />
        {style.labelKey ? t(style.labelKey) : source.type}
      </span>
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[#565e74] dark:text-slate-400">
        {source.type === 'return' && source.returnUid && (
          <Link
            href={`/dashboard/returns-rmas/${encodeURIComponent(source.returnUid)}`}
            className="font-mono text-[#004ac6] dark:text-blue-400 hover:underline"
          >
            {source.returnUid}
          </Link>
        )}
        {source.orderUid && <span>{t('inventory_source_order', { order: source.orderUid })}</span>}
        {conditionKey && <span>· {t(conditionKey)}</span>}
        {source.type === 'stock' && (
          <span className="flex items-center gap-1">
            <Icon name="person" className="text-[13px]" />
            {addedBy ? t('inventory_source_added_by', { name: addedBy }) : t('inventory_source_added_by_unknown')}
          </span>
        )}
      </span>
    </div>
  );
};
