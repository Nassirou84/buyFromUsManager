'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { GET_RETURN_ELIGIBILITY_QUERY_KEY, type ReturnEligibility } from '@/api/order/get-return-eligibility';
import {
  getCreateAdminReturnErrorCode,
  useCreateAdminReturn,
  type AdminReturnResolution,
} from '@/api/order/create-admin-return';
import { GET_PRODUCT_RETURNS_QUERY_KEY } from '@/api/returns/get-product-returns';
import { GET_PRODUCT_RETURNS_SUMMARY_QUERY_KEY } from '@/api/returns/get-product-returns-summary';
import { RETURN_REASON_CODES, getReasonLabelKey } from '@/sections/returns-rmas/shared';

interface ItemLine {
  quantity: number;
  reason: string;
}
interface Errors {
  email?: string;
  items?: string;
  resolution?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INPUT =
  'w-full min-w-0 truncate h-9 px-3 rounded-lg border bg-white dark:bg-slate-800 text-[13px] text-[#0b1c30] dark:text-white placeholder:text-[#737686] focus:outline-none focus:ring-1 focus:ring-[#2563eb] disabled:opacity-60';
const LABEL = 'block mb-1 text-[11px] font-semibold text-[#565e74] dark:text-slate-400 uppercase tracking-wider';

interface CreateReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderUid: string;
  eligibility: ReturnEligibility;
}

// Opens a return on the customer's behalf with the same details as the storefront form: the
// items with a quantity and reason each, the resolution and an optional message. The order
// number and email are pre-filled; the backend applies the storefront's rules and records the admin.
export const CreateReturnModal: React.FC<CreateReturnModalProps> = ({ isOpen, onClose, orderUid, eligibility }) => {
  const { t } = useLocales();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mutate: createReturn, isPending } = useCreateAdminReturn();

  const [email, setEmail] = useState(eligibility.email);
  const [selected, setSelected] = useState<Record<number, ItemLine>>({});
  const [resolution, setResolution] = useState<AdminReturnResolution | ''>('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  // Start from the order's details every time the modal opens.
  useEffect(() => {
    if (isOpen) {
      setEmail(eligibility.email);
      setSelected({});
      setResolution('');
      setMessage('');
      setErrors({});
    }
  }, [isOpen, eligibility.email]);

  const returnable = eligibility.items.filter((item) => item.availableQuantity > 0);

  const toggleItem = (id: number): void => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = { quantity: 1, reason: '' };
      return next;
    });
    setErrors((prev) => ({ ...prev, items: undefined }));
  };

  const updateLine = (id: number, patch: Partial<ItemLine>): void => {
    setSelected((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
    setErrors((prev) => ({ ...prev, items: undefined }));
  };

  // Same checks as the storefront form, before the backend checks them again.
  const validate = (): boolean => {
    const next: Errors = {};
    if (!email.trim()) next.email = t('admin_return_err_email');
    else if (!EMAIL_PATTERN.test(email.trim())) next.email = t('admin_return_err_email_invalid');
    const lines = Object.values(selected);
    if (lines.length === 0) next.items = t('admin_return_err_items');
    else if (lines.some((l) => !l.reason)) next.items = t('admin_return_err_item_reason');
    if (!resolution) next.resolution = t('admin_return_err_resolution');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    if (isPending || !validate()) return;
    createReturn(
      {
        orderUid,
        email: email.trim(),
        resolution: resolution as AdminReturnResolution,
        message: message.trim() || undefined,
        items: Object.entries(selected).map(([itemId, line]) => ({
          itemId: Number(itemId),
          quantity: line.quantity,
          reason: line.reason,
        })),
      },
      {
        onSuccess: (data) => {
          void queryClient.invalidateQueries({ queryKey: [GET_RETURN_ELIGIBILITY_QUERY_KEY, orderUid] });
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURNS_QUERY_KEY] });
          void queryClient.invalidateQueries({ queryKey: GET_PRODUCT_RETURNS_SUMMARY_QUERY_KEY });
          onClose();
          toast.success(t('admin_return_created', { id: data.returnUid }), {
            action: {
              label: t('admin_return_view'),
              onClick: () => router.push(`/dashboard/returns-rmas/${data.returnUid}`),
            },
          });
        },
        onError: (error) => {
          const code = getCreateAdminReturnErrorCode(error);
          toast.error(t(code ? `admin_return_error_${code}` : 'admin_return_error'));
        },
      },
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-2xl max-h-[90vh] grid-cols-[minmax(0,1fr)] overflow-y-auto overflow-x-hidden p-5 sm:p-6 bg-white dark:bg-[#131b2e] border-[#e5eeff] dark:border-slate-800">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[17px] text-[#0b1c30] dark:text-white">
            <Icon name="assignment_return" className="text-[20px] text-[#004ac6] dark:text-blue-400" />
            {t('admin_return_title')}
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#565e74] dark:text-slate-400">
            {t('admin_return_subtitle')}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 min-w-0">
          <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-return-order" className={LABEL}>
                {t('admin_return_order_label')}
              </label>
              <input
                id="admin-return-order"
                value={orderUid}
                readOnly
                className={`${INPUT} border-[#e5eeff] dark:border-slate-700 bg-[#eff4ff] dark:bg-slate-900 font-mono`}
              />
            </div>
            <div>
              <label htmlFor="admin-return-email" className={LABEL}>
                {t('admin_return_email_label')}
              </label>
              <input
                id="admin-return-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                disabled={isPending}
                aria-invalid={!!errors.email}
                className={`${INPUT} ${errors.email ? 'border-[#ba1a1a]' : 'border-[#e5eeff] dark:border-slate-700'}`}
              />
              {errors.email && <p className="mt-1 text-[11px] text-[#ba1a1a] dark:text-red-400">{errors.email}</p>}
            </div>
          </div>

          <div>
            <span className={LABEL}>{t('admin_return_items_label')}</span>
            <div className="flex flex-col gap-2">
              {eligibility.items.map((item) => {
                const line = selected[item.id];
                const active = !!line;
                const disabled = item.availableQuantity === 0 || isPending;
                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-lg border transition-colors ${
                      active
                        ? 'border-[#2563eb] bg-[#eff4ff]/60 dark:bg-slate-800/60'
                        : 'border-[#e5eeff] dark:border-slate-700'
                    } ${item.availableQuantity === 0 ? 'opacity-60' : ''}`}
                  >
                    <label className={`flex items-center gap-3 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleItem(item.id)}
                        disabled={disabled}
                        aria-label={item.title}
                        className="w-4 h-4 rounded accent-[#2563eb] shrink-0"
                      />
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt="" className="w-10 h-10 rounded-md object-cover bg-[#eff4ff] shrink-0" />
                      ) : (
                        <span className="w-10 h-10 rounded-md bg-[#eff4ff] dark:bg-slate-800 shrink-0" />
                      )}
                      <span className="flex flex-col min-w-0 flex-1">
                        <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white truncate">{item.title}</span>
                        <span className="text-[11px] text-[#565e74] dark:text-slate-400 truncate">
                          {[
                            item.variant,
                            item.availableQuantity === 0
                              ? t('admin_return_item_already_returned')
                              : t('admin_return_item_available', { count: item.availableQuantity }),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                    </label>

                    {active && (
                      <div className="mt-3 sm:pl-7 grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)] gap-3">
                        <div>
                          <label htmlFor={`admin-return-qty-${item.id}`} className={LABEL}>
                            {t('admin_return_qty_label')}
                          </label>
                          <select
                            id={`admin-return-qty-${item.id}`}
                            value={line.quantity}
                            onChange={(e) => updateLine(item.id, { quantity: Number(e.target.value) })}
                            disabled={isPending}
                            className={`${INPUT} border-[#e5eeff] dark:border-slate-700`}
                          >
                            {Array.from({ length: item.availableQuantity }, (_, i) => i + 1).map((q) => (
                              <option key={q} value={q}>
                                {q}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor={`admin-return-reason-${item.id}`} className={LABEL}>
                            {t('admin_return_reason_label')}
                          </label>
                          <select
                            id={`admin-return-reason-${item.id}`}
                            value={line.reason}
                            onChange={(e) => updateLine(item.id, { reason: e.target.value })}
                            disabled={isPending}
                            className={`${INPUT} ${
                              !line.reason && errors.items ? 'border-[#ba1a1a]' : 'border-[#e5eeff] dark:border-slate-700'
                            }`}
                          >
                            <option value="" disabled>
                              {t('admin_return_reason_placeholder')}
                            </option>
                            {RETURN_REASON_CODES.map((code) => (
                              <option key={code} value={code}>
                                {t(getReasonLabelKey(code) ?? code)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {returnable.length === 0 && (
              <p className="mt-1.5 text-[12px] text-[#565e74] dark:text-slate-400">{t('admin_return_nothing_left')}</p>
            )}
            {errors.items && <p className="mt-1.5 text-[11px] text-[#ba1a1a] dark:text-red-400">{errors.items}</p>}
          </div>

          <div>
            <span className={LABEL}>{t('admin_return_resolution_label')}</span>
            <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-3" role="radiogroup" aria-label={t('admin_return_resolution_label')}>
              {(['credit', 'refund'] as const).map((value) => {
                const active = resolution === value;
                const disabled = (value === 'credit' && !eligibility.acceptStoreCredit) || isPending;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={disabled}
                    onClick={() => {
                      setResolution(value);
                      setErrors((prev) => ({ ...prev, resolution: undefined }));
                    }}
                    className={`flex items-start gap-2.5 px-3.5 py-3 rounded-lg border text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      active
                        ? 'border-[#2563eb] bg-[#eff4ff] dark:bg-slate-800 ring-1 ring-[#2563eb]'
                        : 'border-[#e5eeff] dark:border-slate-700 hover:border-[#c3c6d7]'
                    }`}
                  >
                    <Icon
                      name={value === 'credit' ? 'card_giftcard' : 'payments'}
                      className="text-[18px] text-[#004ac6] dark:text-blue-400 shrink-0 mt-px"
                    />
                    <span className="flex flex-col min-w-0">
                      <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white">
                        {t(value === 'credit' ? 'rma_refund_type_credit' : 'rma_refund_type_refund')}
                      </span>
                      <span className="text-[11px] text-[#565e74] dark:text-slate-400">
                        {t(
                          value === 'credit'
                            ? eligibility.acceptStoreCredit
                              ? 'admin_return_credit_desc'
                              : 'admin_return_credit_unavailable'
                            : 'admin_return_refund_desc',
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.resolution && <p className="mt-1.5 text-[11px] text-[#ba1a1a] dark:text-red-400">{errors.resolution}</p>}
          </div>

          <div>
            <label htmlFor="admin-return-message" className={LABEL}>
              {t('admin_return_message_label')}
            </label>
            <textarea
              id="admin-return-message"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={isPending}
              placeholder={t('admin_return_message_placeholder')}
              className={`${INPUT} h-auto py-2 resize-y whitespace-pre-wrap break-words border-[#e5eeff] dark:border-slate-700`}
            />
          </div>

          <p className="flex items-start gap-1.5 text-[12px] text-[#565e74] dark:text-slate-400">
            <Icon name="mail" className="text-[15px] shrink-0 mt-px" />
            {t('admin_return_email_notice')}
          </p>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#f0f4ff] dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 text-[13px] font-semibold text-[#565e74] dark:text-slate-300 hover:bg-[#eff4ff] dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
            >
              {t('admin_return_cancel')}
            </button>
            <button
              type="submit"
              disabled={isPending || returnable.length === 0}
              className="px-4 py-2 bg-[#2563eb] hover:bg-[#004ac6] text-white text-[13px] rounded-lg shadow-sm transition-colors flex items-center gap-1.5 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Icon
                name={isPending ? 'progress_activity' : 'assignment_return'}
                className={`text-[16px] ${isPending ? 'animate-spin' : ''}`}
              />
              {t('admin_return_submit')}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
