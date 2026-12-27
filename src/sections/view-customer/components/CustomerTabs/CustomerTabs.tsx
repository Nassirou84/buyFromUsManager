import React, { useRef } from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';

export type CustomerTab = 'orders' | 'devices';

const TABS: { value: CustomerTab; icon: string; labelKey: string }[] = [
  { value: 'orders', icon: 'shopping_bag', labelKey: 'customer_tab_orders' },
  { value: 'devices', icon: 'smartphone', labelKey: 'customer_tab_devices' },
];

export const customerTabId = (tab: CustomerTab): string => `customer-tab-${tab}`;
export const customerPanelId = (tab: CustomerTab): string => `customer-panel-${tab}`;

interface CustomerTabsProps {
  active: CustomerTab;
  onChange: (tab: CustomerTab) => void;
  /** Shown next to the Orders label when known. */
  ordersCount?: number;
}

// Switches the customer page between the order history and the devices / recovery panel.
// Left and right arrows move between tabs, as for a native tab list.
export const CustomerTabs: React.FC<CustomerTabsProps> = ({ active, onChange, ordersCount }) => {
  const { t } = useLocales();
  const refs = useRef<Record<CustomerTab, HTMLButtonElement | null>>({ orders: null, devices: null });

  const onKeyDown = (e: React.KeyboardEvent, index: number): void => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = TABS[(index + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].value;
    onChange(next);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={t('customer_tabs_label')}
      className="flex gap-1 p-1 w-fit rounded-xl bg-[#eff4ff] dark:bg-slate-800"
    >
      {TABS.map((tab, index) => {
        const selected = active === tab.value;
        return (
          <button
            key={tab.value}
            ref={(el) => {
              refs.current[tab.value] = el;
            }}
            id={customerTabId(tab.value)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={customerPanelId(tab.value)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors ${
              selected
                ? 'bg-white dark:bg-[#131b2e] text-[#004ac6] dark:text-blue-300 shadow-xs'
                : 'text-[#565e74] dark:text-slate-400 hover:text-[#0b1c30] dark:hover:text-white'
            }`}
          >
            <Icon name={tab.icon} className="text-[16px]" />
            {t(tab.labelKey)}
            {tab.value === 'orders' && ordersCount !== undefined && (
              <span
                className={`px-1.5 py-px rounded-full text-[10.5px] ${
                  selected ? 'bg-[#dae2fd] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300' : 'bg-white/70 dark:bg-slate-700'
                }`}
              >
                {ordersCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
