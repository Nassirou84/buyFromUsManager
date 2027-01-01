'use client';

import useLocales from '@/locales/use-locales';
import React, { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { GET_PRODUCT_RETURNS_QUERY_KEY } from '@/api/returns/get-product-returns';
import { GET_PRODUCT_RETURN_BY_UID_QUERY_KEY } from '@/api/returns/get-product-return';
import { useUpdateReturnItemCondition } from '@/api/returns/update-return-item-condition';
import { useAddReturnNote } from '@/api/returns/add-return-note';
import { useApproveReturnItem } from '@/api/returns/approve-return-item';
import { useRejectReturnItem } from '@/api/returns/reject-return-item';
import { getCompleteReturnErrorCode, useCompleteProductReturn } from '@/api/returns/complete-product-return';
import {
  getCollectAtFacilityErrorCode,
  useCollectAtFacility,
  type CollectAtFacilityItem,
} from '@/api/returns/collect-at-facility';
import { getVerifyReturnItemsErrorCode, useVerifyReturnItems } from '@/api/returns/verify-return-items';
import { getSendBackErrorCode, useSendBackReturnItem } from '@/api/returns/send-back-return-item';
import { getRetryRefundErrorCode, useRetryRefund } from '@/api/refunds/retry-refund';
import {
  getReconcileRefundErrorCode,
  useReconcileRefund,
  type ReconcileRefundVars,
  type ReconcileRefundResponse,
} from '@/api/refunds/reconcile-refund';
import { getProductReturnByUid } from '@/api/returns/get-product-return';
import { mapApiProductReturn } from './mapper';
import {
  PACKAGING_CONTROL_CODES,
  type ItemCondition,
  type PackagingCheck,
  type ReturnItemDecision,
  type RmaItem,
  type RmaRefund,
  type RmaLine,
} from './types';
import {
  CONDITIONS,
  ReturnDetailHeader,
  ReturnDriverReportCard,
  ReturnItemsCard,
  ReturnLedgerCard,
  ReturnOrderCard,
  ReturnReconcileDialog,
  ReturnRefundCard,
  ReturnSendBackDialog,
  ReturnCollectItemsDialog,
  type ItemsCheckMode,
  ReturnSlipModal,
  type ManualResolution,
  ReturnSummaryCard,
} from './components';

interface ReturnDetailViewProps {
  rma: RmaItem;
  /** Applies an update to the latest return state (so rollbacks never use a stale copy). */
  onUpdate: (updater: (prev: RmaItem) => RmaItem) => void;
  onBack: () => void;
}

// Codes of the checks that passed, as stored in ProductReturnItem.itemControls.
const toControls = (check: PackagingCheck): string[] =>
  (Object.keys(PACKAGING_CONTROL_CODES) as (keyof PackagingCheck)[])
    .filter((key) => check[key])
    .map((key) => PACKAGING_CONTROL_CODES[key]);

export const ReturnDetailView: React.FC<ReturnDetailViewProps> = ({ rma, onUpdate, onBack }) => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  const { mutate: saveInspection, isPending: isSavingInspection, variables: savingVars } =
    useUpdateReturnItemCondition();
  const { mutate: saveNote, isPending: isSavingNote } = useAddReturnNote();
  const { mutate: approveItem, isPending: isApproving, variables: approvingVars } = useApproveReturnItem();
  const { mutate: rejectItem, isPending: isRejecting, variables: rejectingVars } = useRejectReturnItem();
  const { mutate: completeReturn, isPending: isCompleting } = useCompleteProductReturn();
  const { mutate: collectItems, isPending: isCollecting } = useCollectAtFacility();
  const { mutate: verifyItems, isPending: isVerifying } = useVerifyReturnItems();
  // The items check open in the dialog: "collect" when the customer brought the parcel to the
  // facility, "verify" when a driver brought it back. The mode outlives the dialog so its
  // wording doesn't change while it closes.
  const [itemsCheckMode, setItemsCheckMode] = useState<ItemsCheckMode>('collect');
  const [isItemsCheckOpen, setIsItemsCheckOpen] = useState(false);
  const openItemsCheck = (mode: ItemsCheckMode): void => {
    setItemsCheckMode(mode);
    setIsItemsCheckOpen(true);
  };
  const { mutate: sendBackItem, isPending: isSendingBack, variables: sendingBackVars } = useSendBackReturnItem();
  // Rejected line open in the send-back driver picker.
  const [sendBackItemId, setSendBackItemId] = useState<number | null>(null);
  const sendBackLine = rma.lines.find((l) => l.itemId !== undefined && l.itemId === sendBackItemId) ?? null;
  const { mutate: retryRefund, isPending: isRetrying, variables: retryingVars } = useRetryRefund();
  const { mutate: reconcileRefund, isPending: isReconciling, variables: reconcilingVars } = useReconcileRefund();
  // needs_attention attempt open in the manual-resolution dialog.
  const [reconcileTarget, setReconcileTarget] = useState<RmaRefund | null>(null);
  // Line whose approve / reject call is in flight (one at a time per line).
  const decidingItemId = isApproving ? approvingVars?.itemId : isRejecting ? rejectingVars?.itemId : undefined;
  // Lines whose return slips are open in the print modal (null = closed).
  const [slipLineIndexes, setSlipLineIndexes] = useState<number[] | null>(null);
  const closeSlips = useCallback((): void => setSlipLineIndexes(null), []);

  const updateRma = onUpdate;
  // A completed return is closed: its inspection, decisions and note are read-only.
  const isClosed = rma.status === 'completed';
  // A driver brought the parcel back but nobody checked the items yet: inspection waits until
  // every serial number was scanned or typed (the backend refuses it too).
  const needsItemsCheck = rma.status === 'collected' && rma.itemsVerification === null;
  const isInspectionBlocked = isClosed || needsItemsCheck;

  // Replace one line's inspection fields in the local return.
  const setLineInspection = (
    itemId: number,
    inspection: Pick<RmaLine, 'condition' | 'packagingCheck'>,
  ): void => {
    updateRma((prev) => ({
      ...prev,
      lines: prev.lines.map((l) => (l.itemId === itemId ? { ...l, ...inspection } : l)),
    }));
  };

  // Persist one line's inspection (grade + passed checks). The UI updates first; on
  // failure the line goes back to what it was so the admin can retry.
  const persistLineInspection = (
    line: RmaLine,
    next: { condition: ItemCondition; packagingCheck: PackagingCheck },
    successMessage?: string,
  ): void => {
    if (line.itemId === undefined) return;
    const itemId = line.itemId;
    const previous = { condition: line.condition, packagingCheck: line.packagingCheck };

    setLineInspection(itemId, next);
    saveInspection(
      { uid: rma.id, itemId, condition: next.condition, controls: toControls(next.packagingCheck) },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURN_BY_UID_QUERY_KEY, rma.id] });
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURNS_QUERY_KEY] });
          if (successMessage) toast.success(successMessage);
        },
        onError: () => {
          setLineInspection(itemId, previous);
          toast.error(t('rma_toast_inspection_error'));
        },
      },
    );
  };

  // Grade one returned line. Each item is inspected and classified on its own.
  const handleLineConditionSelect = (idx: number, cond: ItemCondition): void => {
    const line = rma.lines[idx];
    if (!line || isInspectionBlocked) return;
    const labelKey = CONDITIONS.find((c) => c.value === cond)?.labelKey;
    persistLineInspection(
      line,
      { condition: cond, packagingCheck: line.packagingCheck },
      t('rma_toast_condition', { condition: labelKey ? t(labelKey) : cond }),
    );
  };

  // Toggle a packaging/accessory check on one returned line. The endpoint requires a
  // grade, so this is only reachable once the line has a condition.
  const handleLinePackagingToggle = (
    idx: number,
    key: keyof RmaLine['packagingCheck'],
    checked: boolean,
  ): void => {
    const line = rma.lines[idx];
    if (!line?.condition || isInspectionBlocked) return;
    persistLineInspection(
      line,
      { condition: line.condition, packagingCheck: { ...line.packagingCheck, [key]: checked } },
      key === 'itemMatch' && checked ? t('rma_toast_item_match') : undefined,
    );
  };

  // Save the inspector note (one per return; saving again replaces it). The note is
  // only applied locally once the backend accepted it.
  const handleSaveNote = (note: string, onSaved: () => void): void => {
    if (isClosed) return;
    saveNote(
      { uid: rma.id, note },
      {
        onSuccess: () => {
          updateRma((prev) => ({ ...prev, inspectorNote: note }));
          onSaved();
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURN_BY_UID_QUERY_KEY, rma.id] });
          toast.success(t('rma_toast_note'));
        },
        onError: () => {
          toast.error(t('rma_toast_note_error'));
        },
      },
    );
  };

  // Replace one line's decision in the local return.
  const setLineDecision = (itemId: number, decision: ReturnItemDecision | null): void => {
    updateRma((prev) => ({
      ...prev,
      lines: prev.lines.map((l) => (l.itemId === itemId ? { ...l, decision } : l)),
    }));
  };

  // Approve or reject one returned item. Each line is decided on its own. The UI
  // updates first; on failure the line goes back to its previous decision so the
  // admin can retry.
  const handleLineDecision = (idx: number, decision: ReturnItemDecision): void => {
    const line = rma.lines[idx];
    if (!line || line.itemId === undefined || isInspectionBlocked) return;
    const itemId = line.itemId;
    const previous = line.decision;
    const decide = decision === 'approved' ? approveItem : rejectItem;

    setLineDecision(itemId, decision);
    decide(
      { itemId },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURN_BY_UID_QUERY_KEY, rma.id] });
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURNS_QUERY_KEY] });
          const title = line.title || t('rma_item_untitled');
          toast.success(
            t(decision === 'approved' ? 'rma_toast_item_approved' : 'rma_toast_item_rejected', { item: title }),
          );
        },
        onError: () => {
          setLineDecision(itemId, previous);
          toast.error(t('rma_toast_item_decision_error'));
        },
      },
    );
  };

  // Assign a driver to bring a rejected item back to the customer. Only applied once
  // the backend accepted it: the return is reloaded to show the redelivery. On error the
  // dialog stays open so the admin can pick another driver, unless the item can no
  // longer be sent back (e.g. already sent back from another session).
  const handleSendBack = (driverId: number, redeliveryDate: string): void => {
    if (!sendBackLine || sendBackLine.itemId === undefined) return;
    const title = sendBackLine.title || t('rma_item_untitled');
    sendBackItem(
      { itemId: sendBackLine.itemId, driverId, redeliveryDate },
      {
        onSuccess: () => {
          setSendBackItemId(null);
          void reloadReturn();
          toast.success(t('rma_toast_sent_back', { item: title }));
        },
        onError: (error) => {
          const code = getSendBackErrorCode(error);
          if (code === 'item_already_sent_back' || code === 'item_not_rejected' || code === 'item_not_collected') {
            setSendBackItemId(null);
            void reloadReturn();
          }
          toast.error(t(code ? `rma_send_back_error_${code}` : 'rma_send_back_error'));
        },
      },
    );
  };

  // The customer brought the parcel in: once every item's serial number matched (checked
  // again by the backend), the return is marked collected and follows the usual inspection.
  // On error the dialog stays open so the admin can fix a number and retry.
  const handleCollectItems = (items: CollectAtFacilityItem[]): void => {
    collectItems(
      { uid: rma.id, items },
      {
        onSuccess: ({ productReturn }) => {
          updateRma((prev) => (productReturn ? mapApiProductReturn(productReturn) : { ...prev, status: 'collected' }));
          setIsItemsCheckOpen(false);
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURN_BY_UID_QUERY_KEY, rma.id] });
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURNS_QUERY_KEY] });
          toast.success(t('rma_toast_collected_at_facility', { id: rma.id }));
        },
        onError: (error) => {
          const code = getCollectAtFacilityErrorCode(error);
          if (code === 'return_cannot_be_marked_collected') {
            setIsItemsCheckOpen(false);
            void reloadReturn();
          }
          toast.error(t(code ? `rma_collect_items_error_${code}` : 'rma_collect_items_error'));
        },
      },
    );
  };
  // A driver brought the parcel back: once every item matched (checked again by the backend),
  // the inspection unlocks. On error the dialog stays open so the admin can rescan and retry,
  // unless the return can't be checked any more (already checked, e.g. from another session).
  const handleVerifyItems = (items: CollectAtFacilityItem[]): void => {
    verifyItems(
      { uid: rma.id, items },
      {
        onSuccess: ({ productReturn }) => {
          updateRma((prev) =>
            productReturn
              ? mapApiProductReturn(productReturn)
              : { ...prev, itemsVerification: { verifiedAtStr: '', verifiedByName: '' } },
          );
          setIsItemsCheckOpen(false);
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURN_BY_UID_QUERY_KEY, rma.id] });
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURNS_QUERY_KEY] });
          toast.success(t('rma_toast_items_verified', { id: rma.id }));
        },
        onError: (error) => {
          const code = getVerifyReturnItemsErrorCode(error);
          if (code === 'return_not_collected' || code === 'return_items_already_verified') {
            setIsItemsCheckOpen(false);
            void reloadReturn();
          }
          toast.error(t(code ? `rma_verify_items_error_${code}` : 'rma_verify_items_error'));
        },
      },
    );
  };
  const hasPendingPickup = rma.collectionReports.some((r) => r.outcome === 'scheduled' || r.outcome === 'in_progress');

  // Complete the return and close the case (after the admin confirmed in the dialog).
  // Only applied once the backend accepted it, using the return it sends back. On
  // failure the case stays open; the dialog too, so the admin can retry, except when
  // the refund outcome is unknown, since retries are blocked until it's reconciled.
  const handleComplete = (closeDialog: () => void): void => {
    completeReturn(
      { uid: rma.id },
      {
        onSuccess: ({ productReturn }) => {
          updateRma((prev) =>
            productReturn ? mapApiProductReturn(productReturn) : { ...prev, status: 'completed' },
          );
          closeDialog();
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURN_BY_UID_QUERY_KEY, rma.id] });
          void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURNS_QUERY_KEY] });
          toast.success(t('rma_toast_completed', { id: rma.id }));
        },
        onError: (error) => {
          const code = getCompleteReturnErrorCode(error);
          if (code === 'refund_outcome_unknown') closeDialog();
          toast.error(t(code ? `rma_complete_error_${code}` : 'rma_toast_complete_error'));
        },
      },
    );
  };

  // Reload the return so the refund list shows the latest attempts. Local edits win
  // over the query cache on this page, so the fresh record replaces them explicitly.
  const reloadReturn = async (): Promise<void> => {
    try {
      const fresh = await getProductReturnByUid(rma.id);
      updateRma(() => mapApiProductReturn(fresh));
    } catch {
      // Keep the current view; the invalidation below refetches on the next visit.
    }
    void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURN_BY_UID_QUERY_KEY, rma.id] });
    void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RETURNS_QUERY_KEY] });
  };

  // Send a new gateway refund for the latest failed attempt. A 502 (refused again, or
  // outcome unknown) still records a new attempt, so the return is reloaded either way.
  const handleRetryRefund = (refund: RmaRefund): void => {
    if (refund.id === undefined) return;
    retryRefund(
      { refundId: refund.id },
      {
        onSuccess: ({ refund: attempt }) => {
          void reloadReturn();
          toast.success(t('rma_toast_refund_retried', { reference: attempt.reference }));
        },
        onError: (error) => {
          const code = getRetryRefundErrorCode(error);
          if (code === 'refund_rejected' || code === 'refund_outcome_unknown') void reloadReturn();
          toast.error(t(code ? `rma_refund_retry_error_${code}` : 'rma_refund_retry_error'));
        },
      },
    );
  };

  // Resolve a refund whose outcome is unknown. Paystack is always checked first, so the
  // toast says whether Paystack or the admin's choice settled it. On success, and on a
  // 409 (already resolved, or Paystack has the refund), the return is reloaded. The
  // dialog stays open on error so the admin can pick the other option or try again.
  const runReconcile = (vars: ReconcileRefundVars, onDone?: () => void): void => {
    reconcileRefund(vars, {
      onSuccess: ({ outcome, refund: attempt }: ReconcileRefundResponse) => {
        void reloadReturn();
        onDone?.();
        const status = t(`rma_refund_status_${attempt.status}`);
        if (outcome === 'still_unresolved') toast.info(t('rma_toast_reconcile_still_unresolved'));
        else toast.success(t(`rma_toast_reconcile_${outcome}`, { reference: attempt.reference, status }));
      },
      onError: (error) => {
        const code = getReconcileRefundErrorCode(error);
        if (code === 'refund_not_awaiting_reconciliation') {
          onDone?.();
          void reloadReturn();
        } else if (code === 'refund_exists_on_gateway') {
          // The check may have linked the Paystack refund id to the attempt.
          void reloadReturn();
        }
        toast.error(t(code ? `rma_reconcile_error_${code}` : 'rma_reconcile_error'));
      },
    });
  };

  const handleCheckWithPaystack = (refund: RmaRefund): void => {
    if (refund.id === undefined) return;
    runReconcile({ refundId: refund.id, resolution: 'sync' });
  };

  const handleResolveManually = (resolution: ManualResolution, note: string): void => {
    if (reconcileTarget?.id === undefined) return;
    runReconcile({ refundId: reconcileTarget.id, resolution, note }, () => setReconcileTarget(null));
  };

  return (
    <div className="flex flex-col w-full gap-4">
      <ReturnDetailHeader
        rma={rma}
        onBack={onBack}
        onPrintSlips={() => setSlipLineIndexes(rma.lines.map((_, idx) => idx))}
        onCollectItems={rma.status === 'initiated' ? () => openItemsCheck('collect') : undefined}
        onVerifyItems={needsItemsCheck ? () => openItemsCheck('verify') : undefined}
      />
      <ReturnSummaryCard rma={rma} />
      <ReturnDriverReportCard rma={rma} />
      {rma.order && <ReturnOrderCard order={rma.order} customerEmail={rma.customerEmail} />}
      <ReturnItemsCard
        rma={rma}
        onVerifyItems={needsItemsCheck ? () => openItemsCheck('verify') : undefined}
        savingItemId={isSavingInspection ? savingVars?.itemId : undefined}
        decidingItemId={decidingItemId}
        onConditionSelect={handleLineConditionSelect}
        onPackagingToggle={handleLinePackagingToggle}
        onDecide={handleLineDecision}
        onPrintSlip={(idx) => setSlipLineIndexes([idx])}
        sendingBackItemId={isSendingBack ? sendingBackVars?.itemId : undefined}
        onSendBack={(idx) => setSendBackItemId(rma.lines[idx]?.itemId ?? null)}
      />
      <ReturnLedgerCard
        rma={rma}
        isSavingNote={isSavingNote}
        onSaveNote={handleSaveNote}
        isCompleting={isCompleting}
        onComplete={handleComplete}
      />
      <ReturnRefundCard
        rma={rma}
        retryingRefundId={isRetrying ? retryingVars?.refundId : undefined}
        onRetry={handleRetryRefund}
        reconcilingRefundId={isReconciling ? reconcilingVars?.refundId : undefined}
        onCheckWithPaystack={handleCheckWithPaystack}
        onResolveManually={setReconcileTarget}
      />
      <ReturnReconcileDialog
        refund={reconcileTarget}
        isReconciling={isReconciling}
        onOpenChange={(open) => !open && setReconcileTarget(null)}
        onConfirm={handleResolveManually}
      />
      <ReturnSendBackDialog
        line={sendBackLine}
        isSending={isSendingBack}
        onOpenChange={(open) => !open && setSendBackItemId(null)}
        onConfirm={handleSendBack}
      />
      <ReturnCollectItemsDialog
        isOpen={isItemsCheckOpen}
        mode={itemsCheckMode}
        lines={rma.lines}
        isCollecting={itemsCheckMode === 'verify' ? isVerifying : isCollecting}
        hasPendingPickup={itemsCheckMode === 'collect' && hasPendingPickup}
        onOpenChange={setIsItemsCheckOpen}
        onConfirm={itemsCheckMode === 'verify' ? handleVerifyItems : handleCollectItems}
      />
      <ReturnSlipModal
        rma={rma}
        lineIndexes={slipLineIndexes ?? []}
        isOpen={slipLineIndexes !== null}
        onClose={closeSlips}
      />
    </div>
  );
};
