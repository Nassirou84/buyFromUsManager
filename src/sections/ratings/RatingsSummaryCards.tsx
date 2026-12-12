import React from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { type RatingsSummary, useGetRatingsSummary } from '@/api/rating/get-ratings-summary';
import { MetricCard } from '@/sections/returns-rmas/components';
import { CARD, SECTION_LABEL } from '@/sections/returns-rmas/shared';

const EMPTY = '—';
const STARS = ['5', '4', '3', '2', '1'] as const;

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

// Change between two counts, in percent (one decimal); null when there is nothing to compare with.
const percentChange = (current: number, previous: number): number | null =>
  previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10;

// KPI strip above the ratings list, from GET /admin/ratings/summary (cached 5 minutes by the API,
// refreshed there whenever a rating is published or taken offline).
export const RatingsSummaryCards: React.FC = () => {
  const { t } = useLocales();
  const waitingFor = useWaitingFor();
  const { data, isLoading, isError, refetch, isRefetching } = useGetRatingsSummary();

  // While loading the values pulse; after an error they read "—" and a retry link shows below.
  const show = (render: (summary: RatingsSummary) => React.ReactNode): React.ReactNode => {
    if (data) return render(data);
    return isLoading ? <Placeholder /> : EMPTY;
  };

  const average = data?.average;
  const trend =
    average && average.rating !== null && average.recentRating !== null
      ? Math.round((average.recentRating - average.rating) * 100) / 100
      : null;
  const newChange = data ? percentChange(data.newRatings.count, data.newRatings.previousCount) : null;
  const pendingCount = data?.pending.count ?? 0;
  const liveCount = data?.average.liveCount ?? 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label={t('ratings_kpi_average')}
          icon="stars"
          iconBox="bg-[#ffdbcd] text-[#943700]"
          value={show((s) => (s.average.rating === null ? EMPTY : `${s.average.rating.toFixed(1)} / 5`))}
          // How the last weeks compare with the overall average: higher is better.
          trend={
            trend !== null &&
            trend !== 0 && (
              <span
                className={`flex items-center gap-0.5 text-[11px] font-semibold ${
                  trend > 0 ? 'text-emerald-600' : 'text-[#ba1a1a] dark:text-red-400'
                }`}
              >
                <Icon name={trend > 0 ? 'arrow_upward' : 'arrow_downward'} className="text-[14px]" />
                {t('ratings_kpi_recent', { value: average?.recentRating?.toFixed(1), days: average?.periodDays })}
              </span>
            )
          }
          footLabel={t('ratings_kpi_live')}
          footValue={show((s) => s.average.liveCount)}
        />

        <MetricCard
          label={t('ratings_kpi_pending')}
          icon="pending_actions"
          iconBox="bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-400"
          value={show((s) => s.pending.count)}
          footLabel={t('ratings_kpi_waiting_longest')}
          footValue={show((s) => waitingFor(s.pending.oldestCreatedAt))}
          footClass={pendingCount > 0 ? 'text-[#bc4800]' : undefined}
        />

        <MetricCard
          label={t('ratings_kpi_new', { days: data?.newRatings.periodDays ?? 30 })}
          icon="trending_up"
          iconBox="bg-[#dae2fd] text-[#004ac6]"
          value={show((s) => s.newRatings.count)}
          trend={
            newChange !== null &&
            newChange !== 0 && (
              <span
                className={`flex items-center gap-0.5 text-[11px] font-semibold ${
                  newChange > 0 ? 'text-[#004ac6] dark:text-blue-400' : 'text-[#565e74] dark:text-slate-400'
                }`}
              >
                <Icon name={newChange > 0 ? 'arrow_upward' : 'arrow_downward'} className="text-[14px]" />
                {`${newChange > 0 ? '+' : ''}${newChange}%`}
              </span>
            )
          }
          footLabel={t('ratings_kpi_with_comment')}
          footValue={show((s) => s.newRatings.withComment)}
        />

        <div className={`${CARD} p-4 flex flex-col gap-1.5`}>
          <div className="flex items-center justify-between">
            <span className={SECTION_LABEL}>{t('ratings_kpi_breakdown')}</span>
            {data?.distribution.positiveShare !== null && data?.distribution.positiveShare !== undefined && (
              <span className="text-[11px] font-semibold text-emerald-600">
                {t('ratings_kpi_positive', { value: `${data.distribution.positiveShare}%` })}
              </span>
            )}
          </div>
          {STARS.map((star) => {
            const count = data?.distribution.stars[star] ?? 0;
            const width = liveCount > 0 ? (count / liveCount) * 100 : 0;
            return (
              <div key={star} className="flex items-center gap-2 text-[11px] text-[#565e74] dark:text-slate-400">
                <span className="w-6 shrink-0" aria-label={t('ratings_stars_label', { rate: star })}>
                  {star}★
                </span>
                <div className="flex-1 bg-[#e5eeff] dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${Number(star) >= 4 ? 'bg-[#2563eb]' : Number(star) === 3 ? 'bg-[#94a3b8]' : 'bg-[#bc4800]'}`}
                    style={{ width: `${width}%` }}
                  ></div>
                </div>
                <span className="w-8 shrink-0 text-right font-semibold text-[#0b1c30] dark:text-white">
                  {data ? count : EMPTY}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {isError && !data && (
        <p role="alert" className="text-[12px] text-[#ba1a1a] dark:text-red-400">
          {t('ratings_kpi_failed')}{' '}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="font-semibold underline disabled:opacity-50"
          >
            {t('ratings_retry')}
          </button>
        </p>
      )}
    </div>
  );
};
