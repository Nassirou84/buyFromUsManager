import React, { useEffect, useState } from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { formatWithCurrency } from '@/utils/lodash';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { type RmaRefund } from '../../types';

export type ManualResolution = 'processed' | 'failed';

interface ReturnReconcileDialogProps {
  /** The needs_attention attempt being resolved; null when closed. */
  refund: RmaRefund | null;
  isReconciling?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (resolution: ManualResolution, note: string) => void;
}

const OPTIONS: { value: ManualResolution; icon: string; labelKey: string; hintKey: string }[] = [
  {
    value: 'processed',
    icon: 'check_circle',
    labelKey: 'rma_reconcile_option_processed',
    hintKey: 'rma_reconcile_option_processed_hint',
  },
  {
    value: 'failed',
    icon: 'cancel',
    labelKey: 'rma_reconcile_option_failed',
    hintKey: 'rma_reconcile_option_failed_hint',
  },
];

// Manual resolution of a refund whose outcome is unknown. The backend asks Paystack
// first and applies its status when it has one, so the admin's choice only counts when
// Paystack has no final answer. "Not sent" is refused while Paystack has a refund for
// it, which prevents releasing the amount and paying the customer twice. The confirm
// button is a plain button so the dialog stays open while the request runs and on error.
export const ReturnReconcileDialog: React.FC<ReturnReconcileDialogProps> = ({
  refund,
  isReconciling = false,
  onOpenChange,
  onConfirm,
}) => {
  const { t } = useLocales();
  const [resolution, setResolution] = useState<ManualResolution | null>(null);
  const [note, setNote] = useState('');

  // Start blank for every attempt the dialog is opened on.
  useEffect(() => {
    setResolution(null);
    setNote('');
  }, [refund?.id]);

  const canConfirm = resolution !== null && note.trim() !== '' && !isReconciling;

  return (
    <AlertDialog open={refund !== null} onOpenChange={(open) => !isReconciling && onOpenChange(open)}>
      <AlertDialogContent className="max-w-md bg-white dark:bg-slate-900 border-[#e5eeff] dark:border-slate-800">
        <AlertDialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-[#ffdbcd] dark:bg-amber-900/40 text-[#bc4800] dark:text-amber-300 shrink-0">
              <Icon name="fact_check" className="text-[20px]" />
            </span>
            <AlertDialogTitle className="text-[16px] text-[#0b1c30] dark:text-white">
              {t('rma_reconcile_dialog_title')}
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-[13px] text-[#565e74] dark:text-slate-400">
            {t('rma_reconcile_dialog_message', {
              reference: refund?.reference ?? '',
              amount: refund ? formatWithCurrency(refund.amount) : '',
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex flex-col gap-2" role="radiogroup" aria-label={t('rma_reconcile_dialog_title')}>
          {OPTIONS.map((option) => {
            const selected = resolution === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={isReconciling}
                onClick={() => setResolution(option.value)}
                className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-colors disabled:opacity-60 ${
                  selected
                    ? 'border-[#2563eb] bg-[#eff4ff] dark:border-blue-500 dark:bg-slate-800'
                    : 'border-[#e5eeff] hover:bg-[#eff4ff]/60 dark:border-slate-700 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon
                  name={selected ? 'check_circle' : 'radio_button_unchecked'}
                  className={`text-[16px] mt-px shrink-0 ${selected ? 'text-[#2563eb] dark:text-blue-400' : 'text-[#737686]'}`}
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white">{t(option.labelKey)}</span>
                  <span className="text-[12px] text-[#565e74] dark:text-slate-400">{t(option.hintKey)}</span>
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold text-[#0b1c30] dark:text-white">{t('rma_reconcile_note_label')}</span>
          <textarea
            className="w-full min-h-[76px] py-2 px-3 bg-[#eff4ff] dark:bg-slate-800 text-[13px] text-[#0b1c30] dark:text-white placeholder:text-[#737686] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563eb] transition-colors resize-y disabled:opacity-60"
            placeholder={t('rma_reconcile_note_placeholder')}
            rows={3}
            value={note}
            disabled={isReconciling}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        <p className="text-[12px] text-[#565e74] dark:text-slate-400">{t('rma_reconcile_dialog_paystack_first')}</p>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isReconciling} className="text-[13px]">
            {t('rma_reconcile_dialog_cancel')}
          </AlertDialogCancel>
          <button
            type="button"
            onClick={() => resolution && onConfirm(resolution, note.trim())}
            disabled={!canConfirm}
            className="px-4 py-2 bg-[#2563eb] hover:bg-[#004ac6] text-white text-[13px] rounded-md shadow-sm transition-colors flex items-center justify-center gap-1.5 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon
              name={isReconciling ? 'progress_activity' : 'task_alt'}
              className={`text-[16px] ${isReconciling ? 'animate-spin' : ''}`}
            />
            {t('rma_reconcile_dialog_confirm')}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
