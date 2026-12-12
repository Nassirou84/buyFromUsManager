import React from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { formatWithSeparator } from '@/utils/lodash';
import { type CustomersSummary, useGetCustomersSummary } from '@/api/user/get-customers-summary';
import { CARD, KPI_LABEL } from './shared';

const EMPTY = '—';

const Placeholder: React.FC = () => (
  <span className="inline-block h-7 w-16 rounded-md bg-[#e5eeff] dark:bg-slate-800 animate-pulse" />
);

interface KpiCardProps {
  label: string;
  icon: string;
  iconBox: string;
  value: React.ReactNode;
  trend?: React.ReactNode;
  note: React.ReactNode;
  children?: React.ReactNode;
}

const KpiCard: React.FC<KpiCardProps> = ({ label, icon, iconBox, value, trend, note, children }) => (
  <div className={`${CARD} p-5 flex flex-col justify-between`}>
    <div className="flex items-center justify-between pb-2">
      <span className={KPI_LABEL}>{label}</span>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${iconBox}`}>
        <Icon name={icon} className="text-[20px]" />
      </div>
    </div>
    <div className="flex items-baseline gap-2 pt-1">
      <span className="text-2xl font-bold text-[#0b1c30] dark:text-white">{value}</span>
      {trend}
    </div>
    <span className="text-[11px] text-[#565e74] dark:text-slate-400 pt-1">{note}</span>
    {children}
  </div>
);

// Change between two counts, in percent (one decimal); null when there is nothing to compare with.
const percentChange = (current: number, previous: number): number | null =>
  previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10;

// KPI strip above the customer list, from GET /admin/customers/summary (cached 5 minutes by the API).
export const CustomersSummaryCards: React.FC = () => {
  const { t } = useLocales();
  const { data, isLoading, isError, refetch, isRefetching } = useGetCustomersSummary();

  // While loading the values pulse; after an error they read "—" and a retry link shows below.
  const show = (render: (summary: CustomersSummary) => React.ReactNode): React.ReactNode => {
    if (data) return render(data);
    return isLoading ? <Placeholder /> : EMPTY;
  };

  const newChange = data ? percentChange(data.newCustomers.count, data.newCustomers.previousCount) : null;
  const repeatRate = data?.repeatRate.rate ?? null;

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label={t('customers_kpi_active')}
          icon="groups"
          iconBox="bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-400"
          value={show((s) => formatWithSeparator(s.customers.count))}
          note={data ? t('customers_kpi_active_note', { count: data.customers.orderedRecently, days: data.customers.periodDays }) : EMPTY}
        />

        <KpiCard
          label={t('customers_kpi_new', { days: data?.newCustomers.periodDays ?? 30 })}
          icon="person_add"
          iconBox="bg-[#eff4ff] dark:bg-slate-800 text-[#2563eb]"
          value={show((s) => formatWithSeparator(s.newCustomers.count))}
          trend={
            newChange !== null &&
            newChange !== 0 && (
              <span
                className={`inline-flex items-center text-[11px] font-semibold ${
                  newChange > 0 ? 'text-[#004ac6] dark:text-blue-400' : 'text-[#ba1a1a] dark:text-red-400'
                }`}
              >
                <Icon name={newChange > 0 ? 'arrow_upward' : 'arrow_downward'} className="text-[14px]" />
                {`${newChange > 0 ? '+' : ''}${newChange}%`}
              </span>
            )
          }
          note={data ? t('customers_kpi_new_note', { count: data.newCustomers.previousCount, days: data.newCustomers.periodDays }) : EMPTY}
        />

        <KpiCard
          label={t('customers_kpi_basket')}
          icon="shopping_bag"
          iconBox="bg-[#ffdbcd] text-[#bc4800]"
          value={show((s) =>
            s.averageBasket.amount === null ? (
              EMPTY
            ) : (
              <>
                {formatWithSeparator(s.averageBasket.amount)}{' '}
                <span className="text-[11px] font-normal text-[#565e74] dark:text-slate-400">
                  {process.env.NEXT_PUBLIC_APP_CURRENCY}
                </span>
              </>
            ),
          )}
          note={data ? t('customers_kpi_basket_note', { count: data.averageBasket.orders, days: data.averageBasket.periodDays }) : EMPTY}
        />

        <KpiCard
          label={t('customers_kpi_repeat')}
          icon="verified_user"
          iconBox="bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-400"
          value={show((s) => (s.repeatRate.rate === null ? EMPTY : `${s.repeatRate.rate}%`))}
          note={
            data
              ? t('customers_kpi_repeat_note', {
                  count: data.repeatRate.repeatCustomers,
                  total: data.repeatRate.orderingCustomers,
                })
              : EMPTY
          }
        >
          <div className="w-full bg-[#e5eeff] dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
            <div className="bg-[#2563eb] h-full rounded-full" style={{ width: `${repeatRate ?? 0}%` }}></div>
          </div>
        </KpiCard>
      </div>
      {isError && !data && (
        <p role="alert" className="text-[12px] text-[#ba1a1a] dark:text-red-400">
          {t('customers_kpi_failed')}{' '}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="font-semibold underline disabled:opacity-50"
          >
            {t('customers_kpi_retry')}
          </button>
        </p>
      )}
    </div>
  );
};
