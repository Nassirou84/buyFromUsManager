import { type RefundType, type RmaItem, type RmaStatus } from './types';

export const CARD =
  'bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-slate-800 shadow-2xs';
export const SECTION_LABEL =
  'text-[11px] font-semibold text-[#565e74] dark:text-slate-400 uppercase tracking-wider';

// Status label i18n keys (ProductReturnStatusEnum).
export const STATUS_LABEL_KEYS: Record<RmaStatus, string> = {
  initiated: 'rma_status_initiated',
  collected: 'rma_status_collected',
  completed: 'rma_status_completed',
};

export const getStatusBadgeClass = (status: RmaStatus): string => {
  switch (status) {
    // Collected: in the inspection bay, waiting for the item decisions.
    case 'collected':
      return 'bg-[#ffdbcd] text-[#943700]';
    case 'completed':
      return 'bg-[#d6f5e6] text-[#0a6b40]';
    default:
      return 'bg-[#dae2fd] text-[#004ac6]';
  }
};

// Refund type label i18n keys (original payment refund vs. store credit).
export const getRefundTypeLabelKey = (refundType: RefundType): string =>
  refundType === 'credit' ? 'rma_refund_type_credit' : 'rma_refund_type_refund';

// Return-reason codes stored by the backend (ProductReturnReasonEnum) → i18n keys.
const REASON_LABEL_KEYS: Record<string, string> = {
  'rr.reason_changed': 'rma_reason_changed',
  'rr.reason_wrong': 'rma_reason_wrong',
  'rr.reason_defective': 'rma_reason_defective',
  'rr.reason_not_described': 'rma_reason_not_described',
  'rr.reason_late': 'rma_reason_late',
  'rr.reason_other': 'rma_reason_other',
};

// Reason codes offered when opening a return, in the storefront form's order.
export const RETURN_REASON_CODES = Object.keys(REASON_LABEL_KEYS);

// i18n key for a stored reason code, or null when the code is unknown.
export const getReasonLabelKey = (code: string): string | null => REASON_LABEL_KEYS[code] ?? null;

// A driver refused the pickup and the return is still waiting to be collected: it needs a
// new pickup (or a decision), so it's highlighted in the queue and on the detail page.
export const isPickupRefused = (rma: Pick<RmaItem, 'status' | 'isDeniedCollection'>): boolean =>
  rma.status === 'initiated' && rma.isDeniedCollection;

// Where a driver-collected return's items stand on their way into the facility: all or some
// dropped off (with a photo), or still with the driver. Null when it doesn't apply: before the
// pickup, for a return collected at the facility, or once an admin checked the items there.
export type DropOffStatus =
  | { kind: 'all' }
  | { kind: 'partial'; done: number; total: number }
  | { kind: 'with_driver' };

export const getDropOffStatus = (
  rma: Pick<RmaItem, 'status' | 'lines' | 'facilityCollection' | 'itemsVerification'>,
): DropOffStatus | null => {
  if (rma.lines.length === 0 || rma.facilityCollection) return null;
  const done = rma.lines.filter((line) => line.dropOff).length;
  if (done === rma.lines.length) return { kind: 'all' };
  if (done > 0) return { kind: 'partial', done, total: rma.lines.length };
  return rma.status === 'collected' && !rma.itemsVerification ? { kind: 'with_driver' } : null;
};

// The driver's reason on the latest refused pickup ('' when none).
export const getLatestRefusalReason = (rma: Pick<RmaItem, 'collectionReports'>): string =>
  [...rma.collectionReports].reverse().find((r) => r.outcome === 'refused')?.deniedReason ?? '';

export interface RefusedCloseState {
  /** Short date from which the case can be closed. */
  availableOnStr: string;
  /** The 14 days since the refusal are over. */
  isWaitOver: boolean;
  /** A new pickup is on, so the case stays open until it's done. */
  hasPendingPickup: boolean;
  /** The case can be closed (without a refund) now. */
  canClose: boolean;
}

// Closing a return whose pickup was refused: the customer is expected to bring the parcel
// to the facility; if they haven't 14 days after the refusal, the case can be closed with
// no refund. Null when the return isn't waiting after a refusal.
export const getRefusedCloseState = (
  rma: Pick<RmaItem, 'status' | 'isDeniedCollection' | 'refusedCloseAvailableAt' | 'collectionReports'>,
  now: Date = new Date(),
): RefusedCloseState | null => {
  if (!isPickupRefused(rma) || !rma.refusedCloseAvailableAt) return null;
  const availableAt = new Date(rma.refusedCloseAvailableAt);
  if (Number.isNaN(availableAt.getTime())) return null;
  const isWaitOver = availableAt.getTime() <= now.getTime();
  const hasPendingPickup = rma.collectionReports.some(
    (r) => r.outcome === 'scheduled' || r.outcome === 'in_progress',
  );
  return {
    availableOnStr: availableAt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }),
    isWaitOver,
    hasPendingPickup,
    canClose: isWaitOver && !hasPendingPickup,
  };
};
