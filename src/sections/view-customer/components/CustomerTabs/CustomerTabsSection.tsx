'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { writeUrlParams } from '@/hooks/use-url-state';
import { CustomerTabs, customerPanelId, customerTabId, type CustomerTab } from './CustomerTabs';

// The tab lives in the URL (?tab=devices) so a section can be linked to directly. Orders is
// the default and is left out of the URL.
export const CUSTOMER_TAB_PARAM = 'tab';

export const parseCustomerTab = (value: string | null): CustomerTab => (value === 'devices' ? 'devices' : 'orders');

// Each tab change pushes a history entry (like the paginated lists), so Back returns to the
// previous tab. Orders is the default, so it is dropped from the URL.
const writeTabToUrl = (tab: CustomerTab): void => {
  writeUrlParams({ [CUSTOMER_TAB_PARAM]: tab }, { [CUSTOMER_TAB_PARAM]: 'orders' }, 'push');
};

interface CustomerTabsSectionProps {
  ordersCount?: number;
  orders: React.ReactNode;
  devices: React.ReactNode;
}

const Panels: React.FC<CustomerTabsSectionProps & { active: CustomerTab; onChange?: (tab: CustomerTab) => void }> = ({
  active,
  onChange,
  ordersCount,
  orders,
  devices,
}) => (
  <div className="flex flex-col gap-4">
    <CustomerTabs active={active} onChange={onChange ?? (() => undefined)} ordersCount={ordersCount} />
    <div role="tabpanel" id={customerPanelId(active)} aria-labelledby={customerTabId(active)}>
      {active === 'devices' ? devices : orders}
    </div>
  </div>
);

const UrlTabs: React.FC<CustomerTabsSectionProps> = (props) => {
  const searchParams = useSearchParams();
  const active = parseCustomerTab(searchParams.get(CUSTOMER_TAB_PARAM));
  return <Panels {...props} active={active} onChange={writeTabToUrl} />;
};

// Tabs for the customer page, read from and written to ?tab=. Reading the URL is wrapped in
// Suspense (as the Next.js docs recommend for useSearchParams); until it resolves the default
// Orders tab is shown.
export const CustomerTabsSection: React.FC<CustomerTabsSectionProps> = (props) => (
  <Suspense fallback={<Panels {...props} active="orders" />}>
    <UrlTabs {...props} />
  </Suspense>
);
