'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatWithCurrency } from '@/utils/lodash';
import { GET_CUSTOMER_QUERY_KEY } from '@/api/user/get-customer';
import type { ApiCustomer } from '@/api/user/get-customers';
import {
  GOODWILL_CREDIT_AMOUNTS,
  type GoodwillCreditAmount,
  useGiveGoodwillCredit,
} from '@/api/user/give-goodwill-credit';

interface GoodwillCreditButtonProps {
  /** User id of the customer. */
  customerId: string;
  customerName: string;
  /** Current store credit balance; undefined while unknown. */
  creditBalance?: number | null;
}

const errorKey = (error: unknown): string => {
  const code = typeof error === 'object' && error !== null ? (error as { error?: unknown }).error : undefined;
  if (code === 'recent_goodwill_credit') return 'customers_goodwill_error_recent';
  if (code === 'not_a_customer') return 'customers_goodwill_error_staff';
  return 'customers_goodwill_error';
};

/**
 * Store credit balance with a "Give goodwill credit" button. The admin picks one of the fixed amounts and
 * confirms; the backend adds the credit and emails the customer.
 */
export const GoodwillCreditButton: React.FC<GoodwillCreditButtonProps> = ({ customerId, customerName, creditBalance }) => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState<GoodwillCreditAmount | null>(null);
  const { mutate: give, isPending } = useGiveGoodwillCredit();

  const close = (): void => {
    if (isPending) return;
    setOpen(false);
    setAmount(null);
  };

  const handleConfirm = (): void => {
    if (amount === null) return;
    give(
      { customerId, amount },
      {
        onSuccess: (result) => {
          // Show the new balance at once, then let the server copy win.
          queryClient.setQueryData<ApiCustomer>([GET_CUSTOMER_QUERY_KEY, customerId], (prev) =>
            prev ? { ...prev, creditBalance: result.balance } : prev,
          );
          void queryClient.invalidateQueries({ queryKey: [GET_CUSTOMER_QUERY_KEY, customerId] });
          toast.success(t('customers_goodwill_success', { amount: formatWithCurrency(result.amount), name: customerName }));
          setOpen(false);
          setAmount(null);
        },
        onError: (error) => {
          toast.error(t(errorKey(error)));
        },
      },
    );
  };

  return (
    <>
      <div className="flex items-center gap-2.5">
        {typeof creditBalance === 'number' && (
          <span className="flex flex-col items-end leading-tight">
            <span className="text-[10.5px] uppercase tracking-wider font-bold text-[#565e74] dark:text-slate-400">
              {t('customers_goodwill_balance')}
            </span>
            <span className="text-[13px] font-bold text-[#0b1c30] dark:text-white tabular-nums">{formatWithCurrency(creditBalance)}</span>
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#004ac6] hover:bg-[#2563eb] text-white text-[12.5px] font-semibold shadow-2xs transition-colors"
        >
          <Icon name="card_giftcard" className="text-[16px]" />
          {t('customers_goodwill_button')}
        </button>
      </div>

      <Dialog open={open} onOpenChange={(next) => !next && close()}>
        <DialogContent className="max-w-md w-[calc(100vw-24px)] flex flex-col gap-4 bg-white dark:bg-[#131b2e] border-[#dce9ff] dark:border-slate-800 p-5 sm:p-6">
          <DialogHeader className="text-left">
            <DialogTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white">{t('customers_goodwill_title')}</DialogTitle>
            <DialogDescription className="text-[12.5px] text-[#565e74] dark:text-slate-400">
              {t('customers_goodwill_desc', { name: customerName })}
            </DialogDescription>
          </DialogHeader>

          <div role="radiogroup" aria-label={t('customers_goodwill_amount')} className="grid grid-cols-2 gap-2">
            {GOODWILL_CREDIT_AMOUNTS.map((value) => {
              const selected = amount === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAmount(value)}
                  disabled={isPending}
                  className={`h-14 rounded-xl border text-[15px] font-bold tabular-nums transition-colors ${
                    selected
                      ? 'border-[#004ac6] bg-[#004ac6] text-white shadow-2xs'
                      : 'border-[#c3c6d7] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0b1c30] dark:text-white hover:bg-[#eff4ff] dark:hover:bg-slate-700'
                  }`}
                >
                  {formatWithCurrency(value)}
                </button>
              );
            })}
          </div>

          <p className="flex items-start gap-1.5 px-3 py-2 rounded-lg bg-[#eff4ff] dark:bg-slate-800 text-[12px] text-[#0b1c30] dark:text-slate-200">
            <Icon name="mail" className="text-[15px] shrink-0 mt-px text-[#004ac6] dark:text-blue-300" />
            <span>
              {amount === null
                ? t('customers_goodwill_email_note')
                : t('customers_goodwill_summary', {
                    amount: formatWithCurrency(amount),
                    balance: formatWithCurrency((creditBalance ?? 0) + amount),
                  })}
            </span>
          </p>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={close}
              disabled={isPending}
              className="px-4 h-10 rounded-lg bg-[#eff4ff] dark:bg-slate-800 text-[#0b1c30] dark:text-white hover:bg-[#dae2fd] dark:hover:bg-slate-700 text-[13px] font-medium transition-colors disabled:opacity-60"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={amount === null || isPending}
              className="flex items-center gap-1.5 px-4 h-10 rounded-lg bg-[#004ac6] hover:bg-[#2563eb] text-white text-[13px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Icon name={isPending ? 'progress_activity' : 'send'} className={`text-[16px] ${isPending ? 'animate-spin' : ''}`} />
              {t('customers_goodwill_confirm')}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
