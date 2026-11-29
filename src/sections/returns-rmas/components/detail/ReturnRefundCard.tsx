import React from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { formatWithCurrency } from '@/utils/lodash';
import { type RmaItem, type RmaRefund, type RmaRefundStatus } from '../../types';
import { SECTION_LABEL } from '../../shared';
import { SectionCard } from '../common/SectionCard';

// Badge look per gateway refund status. needs_attention stands out: its outcome is
// unknown and it blocks any retry until it's reconciled.
const REFUND_STATUS: Record<RmaRefundStatus, { labelKey: string; icon: string; className: string }> = {
  pending: {
    labelKey: 'rma_refund_status_pending',
    icon: 'hourglass_top',
    className: 'bg-[#dae2fd] text-[#004ac6] dark:bg-blue-950 dark:text-blue-300',
  },
  processing: {
    labelKey: 'rma_refund_status_processing',
    icon: 'autorenew',
    className: 'bg-[#dae2fd] text-[#004ac6] dark:bg-blue-950 dark:text-blue-300',
  },
  processed: {
    labelKey: 'rma_refund_status_processed',
    icon: 'check_circle',
    className: 'bg-[#d6f5e6] text-[#0a6b40] dark:bg-emerald-950 dark:text-emerald-300',
  },
  failed: {
    labelKey: 'rma_refund_status_failed',
    icon: 'cancel',
    className: 'bg-[#ffdad6] text-[#93000a] dark:bg-red-950/60 dark:text-red-300',
  },
  needs_attention: {
    labelKey: 'rma_refund_status_needs_attention',
    icon: 'priority_high',
    className: 'bg-[#ffdbcd] text-[#943700] dark:bg-amber-900/40 dark:text-amber-300',
  },
};

const ROW = 'flex items-center justify-between gap-3 py-0.5';
const MUTED = 'text-[#565e74] dark:text-slate-400';
const VALUE = 'text-[#0b1c30] dark:text-white';

const RefundStatusBadge: React.FC<{ status: RmaRefundStatus }> = ({ status }) => {
  const { t } = useLocales();
  const { labelKey, icon, className } = REFUND_STATUS[status] ?? REFUND_STATUS.pending;
  return (
    <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${className}`}>
      <Icon name={icon} className="text-[13px]" />
      {t(labelKey)}
    </span>
  );
};

interface RefundAttemptProps {
  refund: RmaRefund;
  isLatest: boolean;
  isRetrying: boolean;
  onRetry: () => void;
  isReconciling: boolean;
  onCheckWithPaystack: () => void;
  onResolveManually: () => void;
}

// One refund attempt: status, amount breakdown, gateway references and its timeline.
// The latest attempt offers a retry once it has failed (older failed attempts already
// have a newer one). An attempt whose outcome is unknown (needs_attention) offers to
// check it with Paystack or to resolve it by hand.
const RefundAttempt: React.FC<RefundAttemptProps> = ({
  refund,
  isLatest,
  isRetrying,
  onRetry,
  isReconciling,
  onCheckWithPaystack,
  onResolveManually,
}) => {
  const { t } = useLocales();
  const canRetry = isLatest && refund.status === 'failed' && refund.id !== undefined;
  const canReconcile = refund.status === 'needs_attention' && refund.id !== undefined;
  const timeline = [
    { labelKey: 'rma_refund_created_at', value: refund.createdAtStr },
    { labelKey: 'rma_refund_submitted_at', value: refund.submittedAtStr },
    { labelKey: 'rma_refund_processed_at', value: refund.processedAtStr },
    { labelKey: 'rma_refund_failed_at', value: refund.failedAtStr },
    { labelKey: 'rma_refund_updated_at', value: refund.updatedAtStr },
  ].filter((step) => step.value !== '');

  return (
    <div
      className={`flex flex-col gap-3 p-3.5 rounded-lg ${
        isLatest ? 'bg-[#eff4ff]/60 dark:bg-slate-800/60' : 'border border-[#e5eeff] dark:border-slate-800 opacity-80'
      }`}
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex flex-col min-w-0">
          <span className="text-[15px] font-bold text-[#0b1c30] dark:text-white">{formatWithCurrency(refund.amount)}</span>
          <span className="text-[11px] font-mono text-[#565e74] dark:text-slate-400 truncate">{refund.reference}</span>
        </div>
        <RefundStatusBadge status={refund.status} />
      </div>

      {refund.status === 'needs_attention' && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-1.5 text-[12px] font-medium text-[#943700] dark:text-amber-300 min-w-0">
            <Icon name="priority_high" className="text-[15px] mt-px shrink-0" />
            <span>{t('rma_refund_needs_attention_hint')}</span>
          </div>
          {canReconcile && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onCheckWithPaystack}
                disabled={isReconciling}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2563eb] hover:bg-[#004ac6] text-white text-[12px] rounded-lg shadow-sm transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Icon
                  name={isReconciling ? 'progress_activity' : 'sync'}
                  className={`text-[15px] ${isReconciling ? 'animate-spin' : ''}`}
                />
                {t('rma_reconcile_check_btn')}
              </button>
              <button
                type="button"
                onClick={onResolveManually}
                disabled={isReconciling}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-[#c3c6d7] dark:border-slate-600 text-[#0b1c30] dark:text-white hover:bg-[#eff4ff] dark:hover:bg-slate-800 text-[12px] rounded-lg transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Icon name="fact_check" className="text-[15px]" />
                {t('rma_reconcile_manual_btn')}
              </button>
            </div>
          )}
        </div>
      )}
      {(refund.failureReason || canRetry) && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {refund.failureReason ? (
            <div className="flex items-start gap-1.5 text-[12px] text-[#93000a] dark:text-red-300 min-w-0">
              <Icon name="error" className="text-[15px] mt-px shrink-0" />
              <span>
                {t('rma_refund_failure_reason')}: {refund.failureReason}
              </span>
            </div>
          ) : (
            <span />
          )}
          {canRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={isRetrying}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2563eb] hover:bg-[#004ac6] text-white text-[12px] rounded-lg shadow-sm transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Icon
                name={isRetrying ? 'progress_activity' : 'refresh'}
                className={`text-[15px] ${isRetrying ? 'animate-spin' : ''}`}
              />
              {t('rma_refund_retry_btn')}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 text-[12px]">
        {/* Amount breakdown */}
        <div className="flex flex-col">
          <span className={`${SECTION_LABEL} mb-1`}>{t('rma_refund_breakdown')}</span>
          <div className={ROW}>
            <span className={MUTED}>{t('rma_refund_items')}</span>
            <span className={VALUE}>{formatWithCurrency(refund.itemsAmount)}</span>
          </div>
          <div className={ROW}>
            <span className={MUTED}>{t('rma_refund_shipping')}</span>
            <span className={VALUE}>{formatWithCurrency(refund.shippingAmount)}</span>
          </div>
          <div className={ROW}>
            <span className={MUTED}>{t('rma_refund_tax', { rate: refund.taxRate })}</span>
            <span className={VALUE}>{formatWithCurrency(refund.taxAmount)}</span>
          </div>
          <div className={`${ROW} mt-1 pt-1.5 border-t border-[#dbe4ff] dark:border-slate-700 font-semibold`}>
            <span className={VALUE}>{t('rma_refund_total')}</span>
            <span className="text-[#004ac6] dark:text-blue-400">{formatWithCurrency(refund.amount)}</span>
          </div>
        </div>

        {/* Gateway references */}
        <div className="flex flex-col">
          <span className={`${SECTION_LABEL} mb-1`}>{t('rma_refund_gateway')}</span>
          <div className={ROW}>
            <span className={MUTED}>{t('rma_refund_gateway_id')}</span>
            <span className={`${VALUE} font-mono`}>{refund.gatewayRefundId || '—'}</span>
          </div>
          <div className={ROW}>
            <span className={MUTED}>{t('rma_refund_transaction')}</span>
            <span className={`${VALUE} font-mono truncate`}>{refund.transactionReference || '—'}</span>
          </div>
          <div className={ROW}>
            <span className={MUTED}>{t('rma_refund_channel')}</span>
            <span className={VALUE}>{refund.channel || '—'}</span>
          </div>
          {refund.gatewayStatus && (
            <div className={ROW}>
              <span className={MUTED}>{t('rma_refund_gateway_status')}</span>
              <span className={`${VALUE} font-mono`}>{refund.gatewayStatus}</span>
            </div>
          )}
        </div>
      </div>

      {/* Timeline */}
      {timeline.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 border-t border-[#dbe4ff] dark:border-slate-700 text-[11px]">
          {timeline.map((step) => (
            <span key={step.labelKey} className={MUTED}>
              {t(step.labelKey)}: <span className={`${VALUE} font-medium`}>{step.value}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

interface ReturnRefundCardProps {
  rma: RmaItem;
  /** Refund.id whose retry is in flight. */
  retryingRefundId?: number;
  onRetry: (refund: RmaRefund) => void;
  /** Refund.id whose reconciliation is in flight. */
  reconcilingRefundId?: number;
  onCheckWithPaystack: (refund: RmaRefund) => void;
  onResolveManually: (refund: RmaRefund) => void;
}

// Refund details once the case is closed: who closed it and when, the amount owed,
// and every gateway refund attempt (newest first). Store-credit returns have no
// gateway refund, so they show the credit issued instead.
export const ReturnRefundCard: React.FC<ReturnRefundCardProps> = ({
  rma,
  retryingRefundId,
  onRetry,
  reconcilingRefundId,
  onCheckWithPaystack,
  onResolveManually,
}) => {
  const { t } = useLocales();
  const isCredit = rma.refundType === 'credit';
  const total = rma.totalToBeRefunded;

  if (rma.refunds.length === 0 && rma.status !== 'completed') return null;

  return (
    <SectionCard
      icon="payments"
      title={t('rma_refund_title')}
      aside={
        rma.refunds.length > 1 ? (
          <span className="text-[11px] text-[#565e74] dark:text-slate-400">
            {t('rma_refund_attempts', { count: rma.refunds.length })}
          </span>
        ) : undefined
      }
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px]">
        {total !== null && (
          <span className={MUTED}>
            {t(isCredit ? 'rma_refund_credit_issued' : 'rma_refund_owed')}:{' '}
            <span className="text-[14px] font-bold text-[#004ac6] dark:text-blue-400">{formatWithCurrency(total)}</span>
          </span>
        )}
        {rma.completedAtStr && (
          <span className={MUTED}>
            {t('rma_refund_completed_at')}: <span className={`${VALUE} font-medium`}>{rma.completedAtStr}</span>
          </span>
        )}
        {rma.completedByName && (
          <span className={MUTED}>
            {t('rma_refund_completed_by')}: <span className={`${VALUE} font-medium`}>{rma.completedByName}</span>
          </span>
        )}
      </div>

      {rma.refunds.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          {rma.refunds.map((refund, idx) => (
            <RefundAttempt
              key={refund.reference}
              refund={refund}
              isLatest={idx === 0}
              isRetrying={refund.id !== undefined && refund.id === retryingRefundId}
              onRetry={() => onRetry(refund)}
              isReconciling={refund.id !== undefined && refund.id === reconcilingRefundId}
              onCheckWithPaystack={() => onCheckWithPaystack(refund)}
              onResolveManually={() => onResolveManually(refund)}
            />
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 p-3.5 rounded-lg bg-[#eff4ff]/60 dark:bg-slate-800/60 text-[12px] text-[#565e74] dark:text-slate-300">
          <Icon name={isCredit ? 'card_giftcard' : 'info'} className="text-[16px] shrink-0" />
          <span>{t(isCredit ? 'rma_refund_credit_note' : 'rma_refund_none')}</span>
        </div>
      )}
    </SectionCard>
  );
};
