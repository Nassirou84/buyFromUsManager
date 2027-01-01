import React from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { type RmaCollectionCheck, type RmaCollectionOutcome, type RmaCollectionReport, type RmaItem } from '../../types';
import { getRefusedCloseState, isPickupRefused } from '../../shared';
import { SectionCard } from '../common/SectionCard';

const OUTCOME_CLASSES: Record<RmaCollectionOutcome, string> = {
  scheduled: 'bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-300',
  in_progress: 'bg-[#dae2fd] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300',
  collected: 'bg-[#d6f5e6] dark:bg-emerald-950 text-[#0a6b40] dark:text-emerald-300',
  refused: 'bg-[#ffdad6] dark:bg-red-950/60 text-[#93000a] dark:text-red-300',
};

const OUTCOME_ICONS: Record<RmaCollectionOutcome, string> = {
  scheduled: 'calendar_today',
  in_progress: 'local_shipping',
  collected: 'check_circle',
  refused: 'cancel',
};

// Yes / no / not applicable answer to one of the driver's checks.
const CheckAnswer: React.FC<{ value: boolean | null }> = ({ value }) => {
  const { t } = useLocales();
  if (value === null) {
    return <span className="text-[#737686] dark:text-slate-500">{t('rma_driver_check_na')}</span>;
  }
  return value ? (
    <span className="flex items-center gap-1 text-[#0a6b40] dark:text-emerald-400 font-semibold">
      <Icon name="check" className="text-[14px]" />
      {t('rma_driver_check_yes')}
    </span>
  ) : (
    <span className="flex items-center gap-1 text-[#ba1a1a] dark:text-red-400 font-semibold">
      <Icon name="close" className="text-[14px]" />
      {t('rma_driver_check_no')}
    </span>
  );
};

// Packaging / condition answer; anything other than the expected value is flagged.
const GradeAnswer: React.FC<{ value: string | null; ok: string; prefix: string }> = ({ value, ok, prefix }) => {
  const { t } = useLocales();
  if (value === null) {
    return <span className="text-[#737686] dark:text-slate-500">{t('rma_driver_check_unanswered')}</span>;
  }
  return (
    <span
      className={
        value === ok
          ? 'text-[#0a6b40] dark:text-emerald-400 font-semibold'
          : 'text-[#ba1a1a] dark:text-red-400 font-semibold'
      }
    >
      {t(`${prefix}${value}`)}
    </span>
  );
};

const ItemChecks: React.FC<{ check: RmaCollectionCheck }> = ({ check }) => {
  const { t } = useLocales();
  const rows: { label: string; answer: React.ReactNode }[] = [
    { label: t('rma_driver_check_quantity'), answer: <CheckAnswer value={check.quantityVerified} /> },
    { label: t('rma_driver_check_serial'), answer: <CheckAnswer value={check.serialVerified} /> },
    { label: t('rma_driver_check_reason'), answer: <CheckAnswer value={check.reasonVerified} /> },
    {
      label: t('rma_driver_check_packaging'),
      answer: <GradeAnswer value={check.packaging} ok="intact" prefix="rma_driver_packaging_" />,
    },
    {
      label: t('rma_driver_check_condition'),
      answer: <GradeAnswer value={check.condition} ok="as_expected" prefix="rma_driver_condition_" />,
    },
  ];

  return (
    <div className="flex flex-col gap-1.5 p-3 rounded-lg bg-[#eff4ff]/60 dark:bg-slate-800/60">
      <span className="text-[12px] font-semibold text-[#0b1c30] dark:text-white truncate">
        {check.title || t('rma_item_untitled')}
      </span>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-2">
            <dt className="text-[#565e74] dark:text-slate-400">{row.label}</dt>
            <dd>{row.answer}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

const ReportEntry: React.FC<{ report: RmaCollectionReport; attempt: number }> = ({ report, attempt }) => {
  const { t } = useLocales();
  const isDone = report.outcome === 'collected' || report.outcome === 'refused';

  return (
    <li
      className={`flex flex-col gap-3 p-4 rounded-lg border ${
        report.outcome === 'refused'
          ? 'border-[#ba1a1a]/40 dark:border-red-500/40'
          : 'border-[#e5eeff] dark:border-slate-800'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-semibold text-[#565e74] dark:text-slate-400">
            {t('rma_driver_report_attempt', { number: attempt })}
          </span>
          <span className="flex items-center gap-1 text-[13px] font-semibold text-[#0b1c30] dark:text-white truncate">
            <Icon name="person" className="text-[14px] text-[#565e74] dark:text-slate-400 shrink-0" />
            {report.driverName || t('rma_driver_report_unknown_driver')}
          </span>
        </div>
        <span
          className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${OUTCOME_CLASSES[report.outcome]}`}
        >
          <Icon name={OUTCOME_ICONS[report.outcome]} className="text-[13px]" />
          {t(`rma_driver_outcome_${report.outcome}`)}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[#565e74] dark:text-slate-400">
        {report.scheduledForStr && <span>{t('rma_driver_report_scheduled', { date: report.scheduledForStr })}</span>}
        {isDone && report.completedAtStr && (
          <span>{t('rma_driver_report_reported', { date: report.completedAtStr })}</span>
        )}
        {report.signedName && (
          <span>
            {t('rma_driver_report_signed', { name: report.signedName })}
            {report.collectedBy === 'someone_else' && ` · ${t('rma_driver_report_someone_else')}`}
          </span>
        )}
      </div>

      {report.outcome === 'refused' && (
        <div className="flex flex-col gap-0.5 p-3 rounded-lg bg-[#ffdad6] dark:bg-red-950/60 text-[#93000a] dark:text-red-300">
          <span className="text-[11px] font-bold uppercase tracking-wider">{t('rma_driver_report_refusal_reason')}</span>
          <span className="text-[13px] whitespace-pre-line">{report.deniedReason || t('rma_driver_report_no_reason')}</span>
        </div>
      )}

      {report.checks.length > 0 ? (
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-semibold text-[#565e74] dark:text-slate-400 uppercase tracking-wider">
            {t('rma_driver_report_inspection')}
          </span>
          {report.checks.map((check, idx) => (
            <ItemChecks key={`${check.title}-${idx}`} check={check} />
          ))}
        </div>
      ) : (
        isDone && <span className="text-[12px] text-[#737686] dark:text-slate-500">{t('rma_driver_report_no_checks')}</span>
      )}
    </li>
  );
};

interface ReturnDriverReportCardProps {
  rma: RmaItem;
}

// What drivers reported at each pickup of the return, collected or refused: their check of
// every returned item and, for a refusal, the reason. Newest pickup first.
export const ReturnDriverReportCard: React.FC<ReturnDriverReportCardProps> = ({ rma }) => {
  const { t } = useLocales();
  const reports = rma.collectionReports.map((report, idx) => ({ report, attempt: idx + 1 })).reverse();
  const refusedClose = getRefusedCloseState(rma);

  return (
    <SectionCard
      icon="fact_check"
      title={t('rma_driver_report_title')}
      badge={
        isPickupRefused(rma) && (
          <span className="ml-1 px-2 py-0.5 rounded-full bg-[#ba1a1a] text-white text-[11px] font-bold">
            {t('rma_pickup_refused')}
          </span>
        )
      }
    >
      {isPickupRefused(rma) && (
        <div
          role="note"
          className="flex items-start gap-2 p-3 rounded-lg bg-[#ffdbcd]/60 dark:bg-amber-950/40 text-[#943700] dark:text-amber-200 text-[13px]"
        >
          <Icon name="storefront" className="text-[18px] shrink-0 mt-px" />
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">{t('rma_refused_expect_facility_return')}</span>
            {refusedClose && (
              <span className="text-[12px]">
                {refusedClose.isWaitOver
                  ? t('rma_refused_close_unlocked')
                  : t('rma_refused_close_from', { date: refusedClose.availableOnStr })}
              </span>
            )}
          </div>
        </div>
      )}
      {rma.facilityCollection && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-[#d6f5e6] dark:bg-emerald-950 text-[#0a6b40] dark:text-emerald-300 text-[13px]">
          <Icon name="storefront" className="text-[18px] shrink-0 mt-px" />
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">{t('rma_facility_collected_title')}</span>
            <span className="text-[12px]">
              {t('rma_facility_collected_by', {
                name: rma.facilityCollection.collectedByName || t('rma_driver_report_unknown_admin'),
                date: rma.facilityCollection.collectedAtStr,
              })}
            </span>
          </div>
        </div>
      )}
      {rma.itemsVerification && !rma.facilityCollection && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-[#d6f5e6] dark:bg-emerald-950 text-[#0a6b40] dark:text-emerald-300 text-[13px]">
          <Icon name="verified" className="text-[18px] shrink-0 mt-px" />
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">{t('rma_items_verified_title')}</span>
            <span className="text-[12px]">
              {t('rma_items_verified_by', {
                name: rma.itemsVerification.verifiedByName || t('rma_driver_report_unknown_admin'),
                date: rma.itemsVerification.verifiedAtStr,
              })}
            </span>
          </div>
        </div>
      )}
      {reports.length === 0 && !rma.facilityCollection ? (
        <span className="text-[13px] text-[#565e74] dark:text-slate-400">{t('rma_driver_report_empty')}</span>
      ) : reports.length > 0 && (
        <ol className="flex flex-col gap-3">
          {reports.map(({ report, attempt }) => (
            <ReportEntry key={attempt} report={report} attempt={attempt} />
          ))}
        </ol>
      )}
    </SectionCard>
  );
};
