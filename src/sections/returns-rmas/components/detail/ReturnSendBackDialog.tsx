import React, { useEffect, useState } from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import useGetDrivers, { type ApiDriver } from '@/api/user/get-drivers';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { type RmaLine } from '../../types';

interface ReturnSendBackDialogProps {
  /** The rejected line being sent back; null when closed. */
  line: RmaLine | null;
  isSending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (driverId: number, redeliveryDate: string) => void;
}

const driverName = (driver: ApiDriver): string =>
  [driver.firstName, driver.lastName].filter(Boolean).join(' ') || driver.email || `#${driver.id}`;

// Pick the driver who brings a rejected item back to the customer, and the day they do it. The confirm button
// is a plain button so the dialog stays open while the request runs and on error.
export const ReturnSendBackDialog: React.FC<ReturnSendBackDialogProps> = ({
  line,
  isSending = false,
  onOpenChange,
  onConfirm,
}) => {
  const { t } = useLocales();
  const [search, setSearch] = useState('');
  const [driverId, setDriverId] = useState<number | null>(null);
  const [redeliveryDate, setRedeliveryDate] = useState('');
  const { data, isLoading } = useGetDrivers(1, search.trim());
  const drivers = data?.drivers ?? [];

  // Start blank for every line the dialog is opened on.
  useEffect(() => {
    setSearch('');
    setDriverId(null);
    setRedeliveryDate('');
  }, [line?.itemId]);

  const canConfirm = driverId !== null && redeliveryDate !== '' && !isSending;

  return (
    <AlertDialog open={line !== null} onOpenChange={(open) => !isSending && onOpenChange(open)}>
      <AlertDialogContent className="max-w-md bg-white dark:bg-slate-900 border-[#e5eeff] dark:border-slate-800">
        <AlertDialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-[#dbe1ff] dark:bg-blue-900/40 text-[#004ac6] dark:text-blue-300 shrink-0">
              <Icon name="local_shipping" className="text-[20px]" />
            </span>
            <AlertDialogTitle className="text-[16px] text-[#0b1c30] dark:text-white">
              {t('rma_send_back_dialog_title')}
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-[13px] text-[#565e74] dark:text-slate-400">
            {t('rma_send_back_dialog_message', { item: line?.title || t('rma_item_untitled') })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('rma_send_back_search_driver')}
          disabled={isSending}
          className="h-9 w-full px-3 bg-[#eff4ff] dark:bg-slate-800 text-[13px] text-[#0b1c30] dark:text-white placeholder:text-[#737686] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563eb] transition-colors disabled:opacity-60"
        />

        <div
          className="flex flex-col gap-1.5 max-h-[240px] overflow-y-auto"
          role="radiogroup"
          aria-label={t('rma_send_back_dialog_title')}
        >
          {isLoading ? (
            <span className="flex items-center gap-1.5 text-[12px] text-[#565e74] dark:text-slate-400 p-2">
              <Icon name="progress_activity" className="text-[14px] animate-spin" />
              {t('rma_send_back_loading_drivers')}
            </span>
          ) : drivers.length === 0 ? (
            <span className="text-[12px] text-[#565e74] dark:text-slate-400 p-2">{t('rma_send_back_no_drivers')}</span>
          ) : (
            drivers.map((driver) => {
              const selected = driverId === driver.id;
              return (
                <button
                  key={driver.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isSending}
                  onClick={() => setDriverId(driver.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors disabled:opacity-60 ${
                    selected
                      ? 'border-[#2563eb] bg-[#eff4ff] dark:border-blue-500 dark:bg-slate-800'
                      : 'border-[#e5eeff] hover:bg-[#eff4ff]/60 dark:border-slate-700 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon
                    name={selected ? 'check_circle' : 'radio_button_unchecked'}
                    className={`text-[16px] shrink-0 ${selected ? 'text-[#2563eb] dark:text-blue-400' : 'text-[#737686]'}`}
                  />
                  <span className="flex flex-col min-w-0">
                    <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white truncate">
                      {driverName(driver)}
                    </span>
                    <span className="text-[11px] text-[#565e74] dark:text-slate-400">
                      {t('rma_send_back_driver_pending', { count: driver.allPendingDeliveries ?? 0 })}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-[#0b1c30] dark:text-white">
            {t('rma_send_back_date_label')}
          </span>
          <input
            type="date"
            value={redeliveryDate}
            onChange={(e) => setRedeliveryDate(e.target.value)}
            min={new Date().toISOString().slice(0, 10)}
            disabled={isSending}
            className="h-9 w-full px-3 bg-[#eff4ff] dark:bg-slate-800 text-[13px] text-[#0b1c30] dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563eb] transition-colors disabled:opacity-60"
          />
        </label>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSending} className="text-[13px]">
            {t('rma_send_back_cancel')}
          </AlertDialogCancel>
          <button
            type="button"
            onClick={() => canConfirm && onConfirm(driverId, redeliveryDate)}
            disabled={!canConfirm}
            className="px-4 py-2 bg-[#2563eb] hover:bg-[#004ac6] text-white text-[13px] rounded-md shadow-sm transition-colors flex items-center justify-center gap-1.5 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon
              name={isSending ? 'progress_activity' : 'local_shipping'}
              className={`text-[16px] ${isSending ? 'animate-spin' : ''}`}
            />
            {t('rma_send_back_confirm')}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
