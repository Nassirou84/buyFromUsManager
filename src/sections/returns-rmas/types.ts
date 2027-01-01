import { ApiRefundStatus, ProductReturnStatus, RefundType } from '@/api/returns/get-product-returns';

// Return lifecycle status mirrors the backend enum (ProductReturnStatusEnum).
export type RmaStatus = ProductReturnStatus;
export type { RefundType };

// Inspection grade codes, stored as-is in ProductReturnItem.itemCondition.
export type ItemCondition = 'grade_a' | 'grade_b' | 'unsellable';
export const ITEM_CONDITIONS: ItemCondition[] = ['grade_a', 'grade_b', 'unsellable'];

// Per-item decision codes, stored as-is in ProductReturnItem.decision.
export type ReturnItemDecision = 'approved' | 'rejected';

// Per-item inspection checks performed at intake.
export interface PackagingCheck {
  // Original packaging kept / intact.
  packagingKept: boolean;
  // The stated return reason was verified against the item.
  returnCauseChecked: boolean;
  // The received item matches the ordered product/variant.
  itemMatch: boolean;
}

// Control codes stored in ProductReturnItem.itemControls (the checks that passed).
export const PACKAGING_CONTROL_CODES: Record<keyof PackagingCheck, string> = {
  packagingKept: 'packaging_kept',
  returnCauseChecked: 'return_cause_checked',
  itemMatch: 'item_match',
};

// The order a return belongs to, assembled from the embedded returnOrder.
export interface RmaOrder {
  uid: string;
  fullName: string;
  phone: string;
  addressLines: string[];
  orderPrice: number;
  discount: number;
  taxes: number;
  shippingFee: number;
  isPriority: boolean;
  promoCode: string;
  createdAtStr: string;
  deliveredAtStr: string;
}

// A single returned line, assembled from the embedded orderItem on a product return.
export interface RmaLine {
  /** ProductReturnItem.id, used to address the line on the inspection endpoint. */
  itemId?: number;
  title: string;
  /** Storefront product slug, for the "view on storefront" link. */
  slug?: string;
  productImage: string;
  variantImage: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  reason: string;
  /** Product SKU (Product.uid, same as the orders module); '' when missing. */
  sku: string;
  /** Serial number recorded on the order item at fulfillment ('' when none). */
  orderSerialNumber: string;
  // Inspection grade and packaging/accessory checks for this specific item
  // (ProductReturnItem.itemCondition / itemControls). Null until graded.
  condition: ItemCondition | null;
  packagingCheck: PackagingCheck;
  // Approve / reject decision for this specific item (ProductReturnItem.decision).
  // Null until decided.
  decision: ReturnItemDecision | null;
  // Driver run bringing a rejected item back to the customer. Null until sent back.
  redelivery: RmaRedelivery | null;
  // The driver dropped the collected item off at the facility, with a photo. Null until then.
  dropOff: RmaDropOff | null;
}

export interface RmaDropOff {
  photo: string;
  droppedOffAtStr: string;
}

// Where a rejected item stands on its way back to the customer.
export type RmaRedeliveryStatus = 'assigned' | 'in_transit' | 'delivered';

export interface RmaRedelivery {
  driverName: string;
  status: RmaRedeliveryStatus;
  createdAtStr: string;
  completedAtStr: string;
}

// One gateway refund attempt, assembled from the embedded refunds.
export type RmaRefundStatus = ApiRefundStatus;

export interface RmaRefund {
  /** Refund.id, used by the retry endpoint. */
  id?: number;
  reference: string;
  /** Paystack refund id ('' until the gateway accepted the request). */
  gatewayRefundId: string;
  channel: string;
  transactionReference: string;
  itemsAmount: number;
  shippingAmount: number;
  taxAmount: number;
  taxRate: number;
  amount: number;
  status: RmaRefundStatus;
  gatewayStatus: string;
  failureReason: string;
  createdAtStr: string;
  submittedAtStr: string;
  processedAtStr: string;
  failedAtStr: string;
  updatedAtStr: string;
}

// The driver's answers about one returned item at a pickup.
export interface RmaCollectionCheck {
  /** Title of the returned line the answers are about ('' when it can't be matched). */
  title: string;
  quantityVerified: boolean;
  /** Null when there's no serial number to check. */
  serialVerified: boolean | null;
  reasonVerified: boolean;
  packaging: 'intact' | 'damaged' | 'missing' | null;
  condition: 'as_expected' | 'damaged' | null;
}

// Outcome of a pickup run, from the driver's side.
export type RmaCollectionOutcome = 'scheduled' | 'in_progress' | 'collected' | 'refused';

// One pickup run and its driver report, oldest first on the return.
export interface RmaCollectionReport {
  driverName: string;
  outcome: RmaCollectionOutcome;
  scheduledForStr: string;
  completedAtStr: string;
  deniedReason: string;
  signedName: string;
  /** 'self' | 'someone_else' | '' */
  collectedBy: string;
  checks: RmaCollectionCheck[];
}

export interface RmaItem {
  id: string;
  orderRef: string;
  customerName: string;
  customerEmail: string;
  customerCity: string;
  customerSegment: string;
  lifetimeSpend: string;
  returnRate: string;
  totalReturns: string;
  itemTitle: string;
  itemPrice: number;
  itemSku: string;
  itemSize: string;
  itemMaterial: string;
  itemImage: string;
  carrier: string;
  slaRemaining: string;
  status: RmaStatus;
  bay: string;
  condition: ItemCondition;
  packagingCheck: PackagingCheck;
  dispositionRouting: string;
  customerNote: string;
  originalPaid: number;
  logisticsFee: number;
  restockingFee: number;
  reimbursementTotal: number;
  payoutDestination: string;
  isStoreCreditBonusApplied: boolean;
  /** Inspector note (ProductReturn.returnNote); required before approving or rejecting. */
  inspectorNote: string;
  // Fields sourced from GET /product_returns (product_return:read).
  refundType: RefundType;
  createdAtStr: string;
  itemCount: number;
  lines: RmaLine[];
  order: RmaOrder | null;
  /** Amount owed for the approved lines, computed by the backend on completion (null before). */
  totalToBeRefunded: number | null;
  completedAtStr: string;
  /** Admin who closed the case ('' when unknown). */
  completedByName: string;
  /** Gateway refund attempts, newest first (empty for store credit or before completion). */
  refunds: RmaRefund[];
  /** A driver refused a pickup of this return. */
  isDeniedCollection: boolean;
  /** Pickup runs with their driver reports, oldest first (empty until one is assigned). */
  collectionReports: RmaCollectionReport[];
  /** ISO date from which a refused return can be closed without a refund (null when not applicable). */
  refusedCloseAvailableAt: string | null;
  /** Collected at the facility instead of by a driver (null otherwise). */
  facilityCollection: { collectedAtStr: string; collectedByName: string } | null;
  /** Items checked against the order (serial numbers) before inspection; null until then. */
  itemsVerification: { verifiedAtStr: string; verifiedByName: string } | null;
  /** Admin who opened the return for the customer ('' when the customer opened it on the storefront). */
  createdByAdminName: string;
}
