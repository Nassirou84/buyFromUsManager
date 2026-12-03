'use client';

import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Monitor, ShieldCheck, Smartphone, Clock, Ban, LifeBuoy } from 'lucide-react';
import useLocales from '@/locales/use-locales';
import { CARD, KPI_LABEL } from '@/sections/store-customers/shared';
import {
  checkCustomerCard,
  checkCustomerPin,
  RecoveryDevice,
  useCancelDeviceRecovery,
  useGetDeviceRecovery,
  useRecoverDevice,
} from '@/api/user/device-recovery';

interface DevicesRecoveryCardProps {
  customerId: string;
}

const statusClass: Record<RecoveryDevice['status'], string> = {
  trusted: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  revoked: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400',
};

const errorKey = (error: unknown) => {
  const message = (error as { message?: string } | undefined)?.message;
  return message ? `device_recovery_error_${message}` : 'device_recovery_error_generic';
};

/**
 * Customer page: the customer's devices and the support recovery flow. When a customer has
 * lost every trusted device, they sign in on their new device (listed here as pending), and
 * the agent runs identity checks. At least two strong checks must pass (card digits checked
 * by the API, phone call to the number on file, ID document); the device then becomes
 * trusted after the waiting period, and the customer is alerted everywhere.
 */
export const DevicesRecoveryCard: React.FC<DevicesRecoveryCardProps> = ({ customerId }) => {
  const { t } = useLocales();
  const { data, isLoading, isError } = useGetDeviceRecovery(customerId, /^\d+$/.test(customerId));
  const recover = useRecoverDevice(customerId);
  const cancel = useCancelDeviceRecovery(customerId);

  const [deviceId, setDeviceId] = useState<number | null>(null);
  const [cardLast4, setCardLast4] = useState('');
  const [cardMatch, setCardMatch] = useState<boolean | null>(null);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [idVerified, setIdVerified] = useState(false);
  const [lastOrderVerified, setLastOrderVerified] = useState(false);
  const [note, setNote] = useState('');
  const [checkingCard, setCheckingCard] = useState(false);
  const [pin, setPin] = useState('');
  const [pinMatch, setPinMatch] = useState<boolean | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  const recoverable = useMemo(
    () => (data?.devices ?? []).filter((d) => d.status !== 'trusted' && d.keyBound && !d.trustScheduledAt),
    [data?.devices],
  );
  const strongChecks = (pinMatch ? 1 : 0) + (cardMatch ? 1 : 0) + (phoneVerified ? 1 : 0) + (idVerified ? 1 : 0);
  const minChecks = data?.minChecks ?? 2;

  const resetForm = () => {
    setDeviceId(null);
    setCardLast4('');
    setCardMatch(null);
    setPin('');
    setPinMatch(null);
    setPhoneVerified(false);
    setIdVerified(false);
    setLastOrderVerified(false);
    setNote('');
  };

  const runCardCheck = async () => {
    if (!/^\d{4}$/.test(cardLast4)) return;
    setCheckingCard(true);
    try {
      const { match } = await checkCustomerCard(customerId, cardLast4);
      setCardMatch(match);
    } catch (error) {
      toast.error(t(errorKey(error), { defaultValue: t('device_recovery_error_generic') }));
    } finally {
      setCheckingCard(false);
    }
  };

  const runPinCheck = async () => {
    if (!/^\d{6}$/.test(pin)) return;
    setCheckingPin(true);
    try {
      const { match } = await checkCustomerPin(customerId, pin);
      setPinMatch(match);
    } catch (error) {
      toast.error(t(errorKey(error), { defaultValue: t('device_recovery_error_generic') }));
    } finally {
      setCheckingPin(false);
    }
  };

  const submit = () => {
    if (deviceId === null) return;
    recover.mutate(
      {
        deviceId,
        cardLast4: cardMatch ? cardLast4 : undefined,
        recoveryPin: pinMatch ? pin : undefined,
        phoneVerified,
        idVerified,
        lastOrderVerified,
        note: note.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success(t('device_recovery_scheduled', { hours: data?.waitHours ?? 48 }));
          resetForm();
        },
        onError: (error) => toast.error(t(errorKey(error), { defaultValue: t('device_recovery_error_generic') })),
      },
    );
  };

  return (
    <div className={`${CARD} p-5 flex flex-col gap-4`}>
      <div className="flex items-center justify-between">
        <span className={KPI_LABEL}>{t('device_recovery_title')}</span>
        {data && (
          <span className="text-[11px] text-[#565e74] dark:text-slate-400">
            {data.hasTrustedDevice ? t('device_recovery_has_trusted') : t('device_recovery_no_trusted')}
          </span>
        )}
      </div>

      {isLoading && <p className="text-[13px] text-[#565e74]">{t('device_recovery_loading')}</p>}
      {isError && <p className="text-[13px] text-red-600">{t('device_recovery_error_generic')}</p>}

      {data && (
        <>
          <ul className="flex flex-col divide-y divide-[#e5eeff] dark:divide-slate-800">
            {data.devices.length === 0 && (
              <li className="py-2 text-[13px] text-[#565e74]">{t('device_recovery_no_devices')}</li>
            )}
            {data.devices.map((device) => {
              const DeviceIcon = device.deviceType === 'mobile' ? Smartphone : Monitor;
              return (
                <li key={device.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <DeviceIcon className="w-4 h-4 shrink-0 text-[#737686]" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#0b1c30] dark:text-white truncate">{device.name}</p>
                      <p className="text-[11px] text-[#565e74] dark:text-slate-400 truncate">
                        {device.lastSeenAt
                          ? t('device_recovery_last_seen', { date: new Date(device.lastSeenAt).toLocaleString() })
                          : device.userAgent}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {device.trustScheduledAt && (
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-700 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(device.trustScheduledAt).toLocaleString()}
                      </span>
                    )}
                    <span className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${statusClass[device.status]}`}>
                      {t(`device_recovery_status_${device.status}`)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Recovery form */}
          <div className="rounded-lg border border-[#e5eeff] dark:border-slate-800 p-4 flex flex-col gap-3">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#0b1c30] dark:text-white">
              <LifeBuoy className="w-4 h-4" />
              {t('device_recovery_form_title')}
            </p>

            {recoverable.length === 0 ? (
              <p className="text-[12px] text-[#565e74] dark:text-slate-400">{t('device_recovery_none_recoverable')}</p>
            ) : (
              <>
                <label className="flex flex-col gap-1 text-[12px] text-[#565e74] dark:text-slate-400">
                  {t('device_recovery_pick_device')}
                  <select
                    className="h-9 rounded-md border border-[#e5eeff] dark:border-slate-700 bg-transparent px-2 text-[13px] text-[#0b1c30] dark:text-white"
                    value={deviceId ?? ''}
                    onChange={(e) => setDeviceId(e.target.value ? Number(e.target.value) : null)}
                  >
                    <option value="">{t('device_recovery_pick_device_placeholder')}</option>
                    {recoverable.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} — {d.lastSeenAt ? new Date(d.lastSeenAt).toLocaleString() : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-col gap-1 text-[12px] text-[#565e74] dark:text-slate-400">
                  {t('device_recovery_pin_label')}
                  <div className="flex gap-2">
                    <input
                      type="password"
                      autoComplete="off"
                      className="h-9 w-32 rounded-md border border-[#e5eeff] dark:border-slate-700 bg-transparent px-2 text-[13px] tracking-widest text-[#0b1c30] dark:text-white"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="••••••"
                      disabled={!data.hasRecoveryPin}
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                        setPinMatch(null);
                      }}
                    />
                    <button
                      type="button"
                      className="h-9 px-3 rounded-md border border-[#e5eeff] dark:border-slate-700 text-[12px] font-medium disabled:opacity-50"
                      disabled={!data.hasRecoveryPin || pin.length !== 6 || checkingPin || pinMatch !== null}
                      onClick={runPinCheck}
                    >
                      {t('device_recovery_check')}
                    </button>
                    {pinMatch === true && <span className="self-center text-emerald-600 text-[12px] font-medium">{t('device_recovery_card_match')}</span>}
                    {pinMatch === false && <span className="self-center text-red-600 text-[12px] font-medium">{t('device_recovery_card_no_match')}</span>}
                  </div>
                  <span className="text-[11px]">
                    {data.hasRecoveryPin ? t('device_recovery_pin_hint') : t('device_recovery_no_pin')}
                  </span>
                </div>

                <div className="flex flex-col gap-1 text-[12px] text-[#565e74] dark:text-slate-400">
                  {t('device_recovery_card_label')}
                  <div className="flex gap-2">
                    <input
                      className="h-9 w-28 rounded-md border border-[#e5eeff] dark:border-slate-700 bg-transparent px-2 text-[13px] tracking-widest text-[#0b1c30] dark:text-white"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="••••"
                      disabled={!data.hasSavedCard}
                      value={cardLast4}
                      onChange={(e) => {
                        setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4));
                        setCardMatch(null);
                      }}
                    />
                    <button
                      type="button"
                      className="h-9 px-3 rounded-md border border-[#e5eeff] dark:border-slate-700 text-[12px] font-medium disabled:opacity-50"
                      disabled={!data.hasSavedCard || cardLast4.length !== 4 || checkingCard}
                      onClick={runCardCheck}
                    >
                      {t('device_recovery_check')}
                    </button>
                    {cardMatch === true && <span className="self-center text-emerald-600 text-[12px] font-medium">{t('device_recovery_card_match')}</span>}
                    {cardMatch === false && <span className="self-center text-red-600 text-[12px] font-medium">{t('device_recovery_card_no_match')}</span>}
                  </div>
                  {!data.hasSavedCard && <span className="text-[11px]">{t('device_recovery_no_saved_card')}</span>}
                </div>

                {[
                  { value: phoneVerified, set: setPhoneVerified, label: 'device_recovery_check_phone' },
                  { value: idVerified, set: setIdVerified, label: 'device_recovery_check_id' },
                  { value: lastOrderVerified, set: setLastOrderVerified, label: 'device_recovery_check_last_order' },
                ].map((check) => (
                  <label key={check.label} className="flex items-start gap-2 text-[13px] text-[#0b1c30] dark:text-white">
                    <input type="checkbox" className="mt-0.5" checked={check.value} onChange={(e) => check.set(e.target.checked)} />
                    <span>{t(check.label)}</span>
                  </label>
                ))}

                <textarea
                  className="min-h-[64px] rounded-md border border-[#e5eeff] dark:border-slate-700 bg-transparent p-2 text-[13px] text-[#0b1c30] dark:text-white"
                  placeholder={t('device_recovery_note_placeholder')}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />

                <div className="flex items-center justify-between gap-3">
                  <span className={`text-[12px] ${strongChecks >= minChecks ? 'text-emerald-600' : 'text-[#565e74]'}`}>
                    {t('device_recovery_checks_count', { count: strongChecks, required: minChecks })}
                  </span>
                  <button
                    type="button"
                    className="h-9 px-4 rounded-md bg-[#2563eb] text-white text-[13px] font-semibold disabled:opacity-50 flex items-center gap-1.5"
                    disabled={deviceId === null || strongChecks < minChecks || recover.isPending}
                    onClick={submit}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {t('device_recovery_submit', { hours: data.waitHours })}
                  </button>
                </div>
              </>
            )}
          </div>

          {data.recoveries.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className={KPI_LABEL}>{t('device_recovery_history')}</span>
              {data.recoveries.map((r) => (
                <div key={r.uid} className="flex items-center justify-between gap-3 text-[12px]">
                  <div className="min-w-0">
                    <p className="text-[#0b1c30] dark:text-white font-medium truncate">
                      {r.deviceName} · {t(`device_recovery_record_${r.status}`)}
                    </p>
                    <p className="text-[#565e74] dark:text-slate-400 truncate">
                      {new Date(r.createdAt).toLocaleString()} · {r.performedBy ?? '—'} ·{' '}
                      {Object.entries(r.checks)
                        .filter(([, ok]) => ok)
                        .map(([name]) => t(`device_recovery_checkname_${name}`, { defaultValue: name }))
                        .join(', ')}
                    </p>
                  </div>
                  {r.status === 'scheduled' && (
                    <button
                      type="button"
                      className="shrink-0 h-8 px-2.5 rounded-md border border-red-200 text-red-600 text-[12px] font-medium flex items-center gap-1 disabled:opacity-50"
                      disabled={cancel.isPending}
                      onClick={() =>
                        cancel.mutate(r.uid, {
                          onSuccess: () => toast.success(t('device_recovery_cancelled')),
                          onError: (error) => toast.error(t(errorKey(error), { defaultValue: t('device_recovery_error_generic') })),
                        })
                      }
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {t('device_recovery_cancel')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
