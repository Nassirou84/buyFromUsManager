import React, { useEffect, useState } from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { type CollectAtFacilityItem } from '@/api/returns/collect-at-facility';
import { type RmaLine } from '../../types';
import { ProductThumb } from '../common/ProductThumb';

// Same comparison as the backend: case and surrounding spaces don't matter.
export const serialMatches = (entered: string, expected: string): boolean =>
  entered.trim().toLowerCase() === expected.trim().toLowerCase();

interface ReturnCollectItemsDialogProps {
  isOpen: boolean;
  lines: RmaLine[];
  isCollecting?: boolean;
  /** A driver pickup is still scheduled or under way; collecting here cancels it. */
  hasPendingPickup?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (items: CollectAtFacilityItem[]) => void;
}

// The customer brought the parcel to the facility. The admin enters the serial number read on
// each item, which must be exactly the one recorded on the order; an item with no serial number
// is ticked as received. Confirm only unlocks once every item checks out. The expected serial
// isn't shown, so the number has to come from the item itself.
export const ReturnCollectItemsDialog: React.FC<ReturnCollectItemsDialogProps> = ({
  isOpen,
  lines,
  isCollecting = false,
  hasPendingPickup = false,
  onOpenChange,
  onConfirm,
}) => {
  const { t } = useLocales();
  const [serials, setSerials] = useState<Record<number, string>>({});
  const [received, setReceived] = useState<Record<number, boolean>>({});

  // Start blank every time the dialog opens.
  useEffect(() => {
    if (isOpen) {
      setSerials({});
      setReceived({});
    }
  }, [isOpen]);

  const checkable = lines.filter((l): l is RmaLine & { itemId: number } => l.itemId !== undefined);
  const isLineOk = (line: RmaLine & { itemId: number }): boolean =>
    line.orderSerialNumber
      ? serialMatches(serials[line.itemId] ?? '', line.orderSerialNumber)
      : received[line.itemId] === true;
  const allOk = checkable.length > 0 && checkable.length === lines.length && checkable.every(isLineOk);

  const confirm = (): void => {
    if (!allOk || isCollecting) return;
    onConfirm(
      checkable.map((line) =>
        line.orderSerialNumber
          ? { id: line.itemId, serialNumber: (serials[line.itemId] ?? '').trim() }
          : { id: line.itemId, received: true as const },
      ),
    );
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !isCollecting && onOpenChange(open)}>
      <AlertDialogContent className="max-w-lg bg-white dark:bg-slate-900 border-[#e5eeff] dark:border-slate-800">
        <AlertDialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-[#dbe1ff] dark:bg-blue-900/40 text-[#004ac6] dark:text-blue-300 shrink-0">
              <Icon name="inventory" className="text-[20px]" />
            </span>
            <AlertDialogTitle className="text-[16px] text-[#0b1c30] dark:text-white">
              {t('rma_collect_items_title')}
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-[13px] text-[#565e74] dark:text-slate-400">
            {t('rma_collect_items_message')}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {hasPendingPickup && (
          <div
            role="note"
            className="flex items-start gap-2 p-3 rounded-lg bg-[#ffdbcd]/60 dark:bg-amber-950/40 text-[#943700] dark:text-amber-200 text-[13px]"
          >
            <Icon name="local_shipping" className="text-[18px] shrink-0 mt-px" />
            <span>{t('rma_collect_items_pickup_cancelled_note')}</span>
          </div>
        )}

        <ul className="flex flex-col gap-2.5 max-h-[50vh] overflow-y-auto">
          {checkable.map((line) => {
            const entered = serials[line.itemId] ?? '';
            const ok = isLineOk(line);
            const inputId = `collect-serial-${line.itemId}`;
            return (
              <li
                key={line.itemId}
                className={`flex flex-col gap-2 p-3 rounded-lg border ${
                  ok ? 'border-emerald-300 dark:border-emerald-700' : 'border-[#e5eeff] dark:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ProductThumb src={line.variantImage || line.productImage} alt={line.title} className="w-10 h-10 rounded-md" />
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white truncate">
                      {line.title || t('rma_item_untitled')}
                    </span>
                    <span className="text-[11px] text-[#565e74] dark:text-slate-400 truncate">
                      {[line.variantLabel, t('rma_collect_items_quantity', { count: line.quantity })].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  {ok && <Icon name="check_circle" className="text-[18px] text-emerald-600 dark:text-emerald-400 shrink-0" />}
                </div>

                {line.orderSerialNumber ? (
                  <div className="flex flex-col gap-1">
                    <label htmlFor={inputId} className="text-[11px] font-semibold text-[#565e74] dark:text-slate-400">
                      {t('rma_collect_items_serial_label')}
                    </label>
                    <input
                      id={inputId}
                      value={entered}
                      onChange={(e) => setSerials((prev) => ({ ...prev, [line.itemId]: e.target.value }))}
                      onKeyDown={(e) => e.key === 'Enter' && confirm()}
                      disabled={isCollecting}
                      autoComplete="off"
                      spellCheck={false}
                      aria-invalid={entered.trim() !== '' && !ok}
                      placeholder={t('rma_collect_items_serial_placeholder')}
                      className={`h-9 w-full px-3 bg-[#eff4ff] dark:bg-slate-800 text-[13px] font-mono text-[#0b1c30] dark:text-white placeholder:text-[#737686] placeholder:font-sans rounded-lg focus:outline-none focus:ring-1 transition-colors disabled:opacity-60 ${
                        entered.trim() !== '' && !ok ? 'ring-1 ring-[#ba1a1a] focus:ring-[#ba1a1a]' : 'focus:ring-[#2563eb]'
                      }`}
                    />
                    {entered.trim() !== '' && (
                      <span
                        className={`text-[11px] font-medium ${
                          ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#ba1a1a] dark:text-red-400'
                        }`}
                      >
                        {t(ok ? 'rma_collect_items_serial_ok' : 'rma_collect_items_serial_mismatch')}
                      </span>
                    )}
                  </div>
                ) : (
                  <label className="flex items-center gap-2 text-[12px] text-[#0b1c30] dark:text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={received[line.itemId] === true}
                      onChange={(e) => setReceived((prev) => ({ ...prev, [line.itemId]: e.target.checked }))}
                      disabled={isCollecting}
                      className="rounded accent-[#2563eb] w-4 h-4"
                    />
                    {t('rma_collect_items_no_serial')}
                  </label>
                )}
              </li>
            );
          })}
        </ul>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isCollecting} className="text-[13px]">
            {t('rma_collect_items_cancel')}
          </AlertDialogCancel>
          <button
            type="button"
            onClick={confirm}
            disabled={!allOk || isCollecting}
            className="px-4 py-2 bg-[#2563eb] hover:bg-[#004ac6] text-white text-[13px] rounded-md shadow-sm transition-colors flex items-center justify-center gap-1.5 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon
              name={isCollecting ? 'progress_activity' : 'check_circle'}
              className={`text-[16px] ${isCollecting ? 'animate-spin' : ''}`}
            />
            {t('rma_collect_items_confirm')}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
