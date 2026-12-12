import React from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { type DeliveryFleetSummary, useGetDeliveryFleetSummary } from '@/api/order/get-delivery-fleet-summary';

const CARD = 'bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-slate-800 shadow-2xs';
const KPI_LABEL = 'text-[11px] font-semibold text-[#565e74] dark:text-slate-400 uppercase tracking-wider';
const KPI_FOOT = 'mt-4 pt-2.5 flex items-center justify-between gap-2 text-[#565e74] dark:text-slate-400 text-[11px] bg-[#eff4ff]/60 dark:bg-slate-800/60 px-2.5 py-1.5 rounded-lg';

const EMPTY = '—';

const Placeholder: React.FC = () => (
  <span className="inline-block h-7 w-12 rounded-md bg-[#e5eeff] dark:bg-slate-800 animate-pulse" />
);

interface KpiCardProps {
  label: string;
  icon: string;
  iconBox: string;
  value: React.ReactNode;
  valueClass?: string;
  aside?: React.ReactNode;
  foot: React.ReactNode;
}

const KpiCard: React.FC<KpiCardProps> = ({ label, icon, iconBox, value, valueClass, aside, foot }) => (
  <div className={`${CARD} p-5 flex flex-col justify-between`}>
    <div className="flex items-start justify-between">
      <div>
        <span className={KPI_LABEL}>{label}</span>
        <div className="flex items-baseline gap-1.5 mt-1.5">
          <span className={`text-2xl font-bold ${valueClass ?? 'text-[#0b1c30] dark:text-white'}`}>{value}</span>
          {aside}
        </div>
      </div>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${iconBox}`}>
        <Icon name={icon} className="text-[22px]" />
      </div>
    </div>
    {foot}
  </div>
);

// Fleet figures from GET /admin/delivery-fleet/summary (cached 5 minutes by the API). The pill and the
// cards share one query.
const useFleetSummary = (): {
  data: DeliveryFleetSummary | undefined;
  show: (render: (summary: DeliveryFleetSummary) => React.ReactNode) => React.ReactNode;
  isError: boolean;
  isRefetching: boolean;
  refetch: () => unknown;
} => {
  const { data, isLoading, isError, isRefetching, refetch } = useGetDeliveryFleetSummary();
  // While loading the values pulse; after an error they read "—".
  const show = (render: (summary: DeliveryFleetSummary) => React.ReactNode): React.ReactNode => {
    if (data) return render(data);
    return isLoading ? <Placeholder /> : EMPTY;
  };
  return { data, show, isError, isRefetching, refetch };
};

/** Delivery time as "42 min" or "1 h 05". */
const useDuration = (): ((minutes: number | null) => string) => {
  const { t } = useLocales();
  return (minutes) => {
    if (minutes === null) return EMPTY;
    if (minutes < 60) return t('fleet_duration_minutes', { minutes });
    return t('fleet_duration_hours', { hours: Math.floor(minutes / 60), minutes: String(minutes % 60).padStart(2, '0') });
  };
};

// Status pill next to the page title.
export const FleetSummaryPill: React.FC = () => {
  const { t } = useLocales();
  const { data } = useFleetSummary();
  if (!data) return null;

  const onTime = data.performance.onTimeRate;
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#e5eeff] dark:bg-slate-800 rounded-full">
      <span className="relative flex h-2 w-2">
        {data.drivers.onRoad > 0 && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#004ac6] opacity-75"></span>
        )}
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#004ac6]"></span>
      </span>
      <span className="text-[11px] text-[#0b1c30] dark:text-slate-200">{t('fleet_active_couriers', { count: data.drivers.onRoad })}</span>
      {onTime !== null && (
        <>
          <span className="text-[#737686] text-[11px]">•</span>
          <span className="text-[11px] text-[#0b1c30] dark:text-white font-semibold">{t('fleet_sla', { value: `${onTime}%` })}</span>
        </>
      )}
      <span className="text-[#737686] text-[11px]">•</span>
      <span className="text-[11px] text-[#565e74] dark:text-slate-300">{t('fleet_delivered_today', { count: data.performance.completedToday })}</span>
    </div>
  );
};

// KPI cards above the roster and dispatch panels.
export const FleetSummaryCards: React.FC = () => {
  const { t } = useLocales();
  const duration = useDuration();
  const { data, show, isError, isRefetching, refetch } = useFleetSummary();

  const onTime = data?.performance.onTimeRate ?? null;
  const waiting = data ? data.drivers.busy - data.drivers.onRoad : 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label={t('fleet_kpi_on_duty')}
          icon="two_wheeler"
          iconBox="bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-400"
          value={show((s) => s.drivers.onRoad)}
          aside={data && <span className="text-[13px] text-[#565e74] dark:text-slate-400">{t('fleet_of_drivers', { count: data.drivers.total })}</span>}
          foot={
            <div className={KPI_FOOT}>
              <span className="text-[#004ac6] dark:text-blue-400 font-semibold">{t('fleet_n_waiting_to_start', { count: waiting })}</span>
              <span>{t('fleet_n_free', { count: data?.drivers.free ?? 0 })}</span>
            </div>
          }
        />

        <KpiCard
          label={t('fleet_kpi_in_transit')}
          icon="local_shipping"
          iconBox="bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-400"
          value={show((s) => s.runs.open)}
          aside={
            data && (
              <span className="text-[13px] text-[#004ac6] dark:text-blue-400 font-semibold">
                {t('fleet_n_in_progress', { count: data.runs.inProgress })}
              </span>
            )
          }
          foot={
            <div className={KPI_FOOT}>
              <span>{t('fleet_run_deliveries')}: <strong>{data?.runs.deliveries ?? EMPTY}</strong></span>
              <span>{t('fleet_run_collections')}: <strong>{data?.runs.collections ?? EMPTY}</strong></span>
              <span>{t('fleet_run_redeliveries')}: <strong>{data?.runs.redeliveries ?? EMPTY}</strong></span>
            </div>
          }
        />

        <KpiCard
          label={t('fleet_kpi_unassigned')}
          icon="pending_actions"
          iconBox="bg-[#ffdbcd] text-[#bc4800]"
          value={show((s) => s.queue.ordersToAssign)}
          valueClass="text-[#bc4800]"
          aside={<span className="text-[13px] text-[#565e74] dark:text-slate-400">{t('fleet_orders_ready')}</span>}
          foot={
            <div className={KPI_FOOT}>
              <span className={data?.queue.priorityOrders ? 'text-[#bc4800] font-semibold' : undefined}>
                {t('fleet_n_priority', { count: data?.queue.priorityOrders ?? 0 })}
              </span>
              <span>{t('fleet_n_returns_to_collect', { count: data?.queue.returnsToCollect ?? 0 })}</span>
            </div>
          }
        />

        <KpiCard
          label={t('fleet_kpi_avg_window', { days: data?.performance.periodDays ?? 30 })}
          icon="timer"
          iconBox="bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-400"
          value={show((s) => duration(s.performance.averageMinutes))}
          aside={
            data && (
              <span className="text-[11px] text-[#565e74] dark:text-slate-400 font-medium">
                {t('fleet_n_completed', { count: data.performance.completed })}
              </span>
            )
          }
          foot={
            <div className="mt-4 pt-2.5 flex items-center gap-1.5">
              <div className="w-full bg-[#e5eeff] dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                <div className="bg-[#2563eb] h-full rounded-full" style={{ width: `${onTime ?? 0}%` }}></div>
              </div>
              <span className="text-[11px] text-[#565e74] dark:text-slate-400 whitespace-nowrap">
                {onTime === null ? t('fleet_on_time_none') : t('fleet_on_time', { value: `${onTime}%` })}
              </span>
            </div>
          }
        />
      </div>
      {isError && !data && (
        <p role="alert" className="text-[12px] text-[#ba1a1a] dark:text-red-400">
          {t('fleet_kpi_failed')}{' '}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="font-semibold underline disabled:opacity-50"
          >
            {t('fleet_kpi_retry')}
          </button>
        </p>
      )}
    </div>
  );
};
