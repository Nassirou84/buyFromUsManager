import React from 'react';
import useLocales from '@/locales/use-locales';
import { type ItemCondition, type ReturnItemDecision, type RmaItem, type RmaLine } from '../../types';
import { Icon } from '@/components/lucide-icon';
import { SECTION_LABEL } from '../../shared';
import { SectionCard } from '../common/SectionCard';
import { ReturnLineItem } from './ReturnLineItem';

interface ReturnItemsCardProps {
  rma: RmaItem;
  /** ProductReturnItem.id whose inspection is currently being saved. */
  savingItemId?: number;
  /** ProductReturnItem.id whose approve / reject call is in flight. */
  decidingItemId?: number;
  onConditionSelect: (lineIndex: number, condition: ItemCondition) => void;
  onPackagingToggle: (lineIndex: number, key: keyof RmaLine['packagingCheck'], checked: boolean) => void;
  onDecide: (lineIndex: number, decision: ReturnItemDecision) => void;
  onPrintSlip: (lineIndex: number) => void;
  /** ProductReturnItem.id whose send-back call is in flight. */
  sendingBackItemId?: number;
  onSendBack: (lineIndex: number) => void;
  /** Set while a driver-collected return waits for its items check: inspection stays locked. */
  onVerifyItems?: () => void;
}

// Quality grading card: every returned line with its inspection controls.
export const ReturnItemsCard: React.FC<ReturnItemsCardProps> = ({
  rma,
  savingItemId,
  decidingItemId,
  onConditionSelect,
  onPackagingToggle,
  onDecide,
  onPrintSlip,
  sendingBackItemId,
  onSendBack,
  onVerifyItems,
}) => {
  const { t } = useLocales();
  // A completed return is closed: its inspection is kept as the record of the refund.
  const isClosed = rma.status === 'completed';
  // A driver brought the parcel back: the serial numbers are checked before anything is graded.
  const needsItemsCheck = onVerifyItems !== undefined;
  const isLocked = isClosed || needsItemsCheck;

  return (
    <SectionCard
      icon="grading"
      title={t('rma_inspection_title')}
      aside={<span className="text-[11px] text-[#565e74] dark:text-slate-400">{t('rma_inspector')}</span>}
    >
      <div className="flex flex-col gap-2.5">
        {needsItemsCheck && (
          <div
            role="note"
            className="flex items-center gap-2 flex-wrap px-3 py-2 rounded-lg bg-[#ffdbcd]/60 dark:bg-amber-950/40 text-[12px] font-medium text-[#943700] dark:text-amber-200"
          >
            <Icon name="qr_code_scanner" className="text-[16px] shrink-0" />
            <span className="flex-1 min-w-[12rem]">{t('rma_inspection_needs_items_check')}</span>
            <button
              type="button"
              onClick={onVerifyItems}
              className="px-3 py-1.5 bg-[#2563eb] hover:bg-[#004ac6] text-white text-[12px] rounded-md shadow-sm transition-colors font-semibold"
            >
              {t('rma_verify_items_btn')}
            </button>
          </div>
        )}
        {isClosed && (
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#eff4ff] dark:bg-slate-800 text-[12px] font-medium text-[#565e74] dark:text-slate-300">
            <Icon name="lock" className="text-[15px] shrink-0" />
            <span>{t('rma_inspection_locked')}</span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className={SECTION_LABEL}>{t('rma_returned_items')}</span>
          <span className="text-[11px] text-[#565e74] dark:text-slate-400">
            {t('rma_items_count', { count: rma.itemCount })}
          </span>
        </div>

        {rma.lines.length === 0 ? (
          <p className="text-[12px] text-[#565e74] dark:text-slate-400 p-4 bg-[#eff4ff]/60 dark:bg-slate-800/60 rounded-lg">
            {t('rma_no_items')}
          </p>
        ) : (
          rma.lines.map((line, idx) => (
            <ReturnLineItem
              key={idx}
              line={line}
              index={idx}
              // The inspection workbench is only available once the item has been collected.
              showInspection={rma.status !== 'initiated'}
              isLocked={isLocked}
              isSaving={line.itemId !== undefined && line.itemId === savingItemId}
              onConditionSelect={(cond) => onConditionSelect(idx, cond)}
              onPackagingToggle={(key, checked) => onPackagingToggle(idx, key, checked)}
              isDeciding={line.itemId !== undefined && line.itemId === decidingItemId}
              onDecide={(decision) => onDecide(idx, decision)}
              onPrintSlip={() => onPrintSlip(idx)}
              isSendingBack={line.itemId !== undefined && line.itemId === sendingBackItemId}
              onSendBack={() => onSendBack(idx)}
            />
          ))
        )}

        {rma.customerNote && (
          <div className="text-[11px] text-[#565e74] dark:text-slate-400 px-1">
            {t('rma_customer_note')}: <em className="text-[#0b1c30] dark:text-white">&quot;{rma.customerNote}&quot;</em>
          </div>
        )}
      </div>
    </SectionCard>
  );
};
