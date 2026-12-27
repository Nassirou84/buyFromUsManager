import React from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { formatWithCurrency } from '@/utils/lodash';
import { useGetProductReturnsSummary } from '@/api/returns/get-product-returns-summary';
import { getReasonLabelKey } from '../../shared';
import { MetricCard, type MetricCardProps } from './MetricCard';

const EMPTY = '—';

const Placeholder: React.FC = () => (
  <span className="inline-block h-6 w-12 rounded-md bg-[#e5eeff] dark:bg-slate-800 animate-pulse" />
);

// Time since an ISO date, as "3d 4h", "5h" or "12 min".
const useWaitingFor = (): ((iso: string | null) => string) => {
  const { t } = useLocales();
  return (iso) => {
    if (!iso) return EMPTY;
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    if (days > 0) return t('rma_duration_days_hours', { days, hours });
    if (hours > 0) return t('rma_duration_hours', { hours });
    return t('rma_duration_minutes', { minutes });
  };
};

// Operational metrics strip, from GET /admin/product-returns/summary (cached 5 minutes by the API).
export const ReturnsMetrics: React.FC = () => {
  const { t } = useLocales();
  const waitingFor = useWaitingFor();
  const { data, isLoading, isError, refetch, isRefetching } = useGetProductReturnsSummary();

  // While loading the values pulse; after an error they read "—" and a retry link shows below.
  const show = (render: (summary: NonNullable<typeof data>) => React.ReactNode): React.ReactNode => {
    if (data) return render(data);
    return isLoading ? <Placeholder /> : EMPTY;
  };

  const rate = data?.returnRate;
  const rateDelta =
    rate && rate.rate !== null && rate.previousRate !== null
      ? Math.round((rate.rate - rate.previousRate) * 10) / 10
      : null;
  const topReason = rate?.topReason;
  const topReasonKey = topReason ? getReasonLabelKey(topReason.code) : null;
  const needsAttention = data?.refundedToday.refundsNeedingAttention ?? 0;

  const metrics: MetricCardProps[] = [
    {
      label: t('rma_metric_open_requests'),
      icon: 'assignment_return',
      iconBox: 'bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-400',
      value: show((s) => s.open.count),
      // Refused pickups need someone to act, so they take the trend slot when there are any.
      trend: data && (data.open.pickupsRefused > 0 ? (
        <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#ffdad6] dark:bg-red-950/60 text-[#ba1a1a] dark:text-red-300 text-[11px] font-bold">
          <Icon name="cancel" className="text-[14px]" />
          {t('rma_pickups_refused', { count: data.open.pickupsRefused })}
        </span>
      ) : data.open.createdToday > 0 && (
        <span className="flex items-center gap-0.5 text-[#004ac6] dark:text-blue-400 text-[11px] font-semibold">
          <Icon name="trending_up" className="text-[14px]" />
          {t('rma_today_delta', { count: data.open.createdToday })}
        </span>
      )),
      footLabel: t('rma_awaiting_pickup'),
      footValue: show((s) => t('rma_returns_count', { count: s.open.awaitingPickup })),
    },
    {
      label: t('rma_metric_awaiting_inspection'),
      icon: 'verified',
      iconBox: 'bg-[#ffdbcd] text-[#943700]',
      value: show((s) => s.inspection.count),
      trend: data && data.inspection.itemsPendingDecision > 0 && (
        <span className="flex items-center gap-0.5 text-[#bc4800] text-[11px] font-semibold">
          <Icon name="schedule" className="text-[14px]" />
          {t('rma_items_to_decide', { count: data.inspection.itemsPendingDecision })}
        </span>
      ),
      footLabel: t('rma_waiting_longest'),
      footValue: show((s) => waitingFor(s.inspection.oldestOpenedAt)),
      footClass: data?.inspection.oldestOpenedAt ? 'text-[#bc4800]' : undefined,
    },
    {
      label: t('rma_metric_refunded_today'),
      icon: 'payments',
      iconBox: 'bg-[#dae2fd] text-[#004ac6]',
      value: show((s) => formatWithCurrency(s.refundedToday.amount)),
      trend: data && (
        <span className="text-[#565e74] dark:text-slate-400 text-[11px]">
          {t('rma_returns_count', { count: data.refundedToday.count })}
        </span>
      ),
      footLabel: t('rma_refunds_to_reconcile'),
      footValue: show((s) => s.refundedToday.refundsNeedingAttention),
      footClass: needsAttention > 0 ? 'text-[#bc4800]' : undefined,
    },
    {
      label: t('rma_metric_return_rate', { days: rate?.periodDays ?? 30 }),
      icon: 'query_stats',
      iconBox: 'bg-[#e5eeff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-400',
      value: show((s) => (s.returnRate.rate === null ? EMPTY : `${s.returnRate.rate}%`)),
      // Fewer returns is better: a drop is green, a rise is red.
      trend: rateDelta !== null && rateDelta !== 0 && (
        <span
          className={`flex items-center gap-0.5 text-[11px] font-semibold ${
            rateDelta < 0 ? 'text-emerald-600' : 'text-[#ba1a1a] dark:text-red-400'
          }`}
          title={t('rma_rate_previous', { value: `${rate?.previousRate}%`, days: rate?.periodDays })}
        >
          <Icon name={rateDelta < 0 ? 'arrow_downward' : 'arrow_upward'} className="text-[14px]" />
          {t('rma_rate_delta', { value: `${rateDelta > 0 ? '+' : ''}${rateDelta}` })}
        </span>
      ),
      footLabel: t('rma_primary_cause'),
      footValue: show(() =>
        topReason
          ? `${topReasonKey ? t(topReasonKey) : topReason.code} (${topReason.share}%)`
          : EMPTY,
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m) => (
          <MetricCard key={m.label} {...m} />
        ))}
      </div>
      {isError && !data && (
        <p role="alert" className="text-[12px] text-[#ba1a1a] dark:text-red-400">
          {t('rma_metrics_failed')}{' '}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="font-semibold underline disabled:opacity-50"
          >
            {t('rma_metrics_retry')}
          </button>
        </p>
      )}
    </div>
  );
};
