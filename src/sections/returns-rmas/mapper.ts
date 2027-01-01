import type {
  ApiCollectionReport,
  ApiProductReturn,
  ApiProductReturnItem,
  ApiRefund,
  ApiReturnItemRedelivery,
  ApiReturnOrder,
} from '@/api/returns/get-product-returns';
import {
  ITEM_CONDITIONS,
  PACKAGING_CONTROL_CODES,
  type ItemCondition,
  type PackagingCheck,
  type ReturnItemDecision,
  type RmaCollectionReport,
  type RmaItem,
  type RmaLine,
  type RmaOrder,
  type RmaRedelivery,
  type RmaRefund,
} from './types';

// Format the backend ISO timestamp to a short, locale-neutral label for the list.
const formatCreatedAt = (iso: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// Date only (no time) for order milestones like the delivery date.
const formatDate = (iso?: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

// Assemble the order the return belongs to from the embedded returnOrder.
const toOrder = (order: ApiReturnOrder | undefined): RmaOrder | null => {
  if (!order) return null;
  const localityLine = [order.city, [order.state].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ');
  const addressLines = [order.street, order.suite, localityLine, order.country].filter(
    (l): l is string => Boolean(l && l.trim()),
  );

  return {
    uid: order.uid ?? '',
    fullName: order.fullName ?? '',
    phone: order.phone ?? '',
    addressLines,
    orderPrice: order.orderPrice ?? 0,
    discount: order.discount ?? 0,
    taxes: order.taxes ?? 0,
    shippingFee: order.shippingFee ?? 0,
    isPriority: order.isPriority ?? false,
    promoCode: order.promoCode ?? '',
    createdAtStr: formatCreatedAt(order.createdAt ?? ''),
    deliveredAtStr: formatDate(order.deliveredAt),
  };
};

// Only accept the grade codes this UI knows; anything else reads as "not graded".
const toCondition = (value?: string | null): ItemCondition | null =>
  ITEM_CONDITIONS.includes(value as ItemCondition) ? (value as ItemCondition) : null;

// Only accept the decision codes this UI knows; anything else reads as "undecided".
const toDecision = (value?: string | null): ReturnItemDecision | null =>
  value === 'approved' || value === 'rejected' ? value : null;

// itemControls lists the checks that passed; every other check is unticked.
const toPackagingCheck = (controls?: string[] | null): PackagingCheck => {
  const passed = new Set(controls ?? []);
  return {
    packagingKept: passed.has(PACKAGING_CONTROL_CODES.packagingKept),
    returnCauseChecked: passed.has(PACKAGING_CONTROL_CODES.returnCauseChecked),
    itemMatch: passed.has(PACKAGING_CONTROL_CODES.itemMatch),
  };
};

// Assemble one return line from the embedded orderItem. The product cover is the
// "return image"; the selected variant carries its own label and photo.
const toLine = (item: ApiProductReturnItem): RmaLine => {
  const orderItem = item.orderItem;
  const product = orderItem?.product;
  const variant = orderItem?.variant ?? undefined;
  const variantImage = typeof variant?.image === 'string' ? variant.image : '';

  return {
    itemId: item.id,
    title: product?.title ?? '',
    slug: product?.slug ?? undefined,
    productImage: product?.coverImage ?? '',
    variantImage,
    variantLabel: orderItem?.variantLabel ?? '',
    // Returned quantity (the line on the return), not the full ordered quantity.
    quantity: item.quantity ?? 0,
    unitPrice: orderItem?.unitPrice ?? product?.actualPrice ?? 0,
    reason: item.reason ?? '',
    sku: product?.uid ?? '',
    orderSerialNumber: orderItem?.productSerialNumber?.trim() ?? '',
    condition: toCondition(item.itemCondition),
    packagingCheck: toPackagingCheck(item.itemControls),
    decision: toDecision(item.decision),
    redelivery: toRedelivery(item.redelivery),
    dropOff: item.dropOffPhoto && item.droppedOffAt
      ? { photo: item.dropOffPhoto, droppedOffAtStr: formatCreatedAt(item.droppedOffAt) }
      : null,
  };
};

// Send-back state of a rejected item, from its redelivery assignment.
const toRedelivery = (redelivery?: ApiReturnItemRedelivery | null): RmaRedelivery | null => {
  if (!redelivery) return null;
  return {
    driverName: redelivery.driverName ?? '',
    status: redelivery.isCompleted ? 'delivered' : redelivery.isStarted ? 'in_transit' : 'assigned',
    createdAtStr: formatCreatedAt(redelivery.createdAt ?? ''),
    completedAtStr: formatCreatedAt(redelivery.completedAt ?? ''),
  };
};

// Assemble one gateway refund attempt. Dates keep the time, since refunds can move
// through several statuses on the same day.
const toRefund = (refund: ApiRefund): RmaRefund => ({
  id: refund.id,
  reference: refund.reference,
  gatewayRefundId: refund.refundTransactionNumber ?? '',
  channel: refund.channel ?? '',
  transactionReference: refund.transactionReference ?? '',
  itemsAmount: refund.itemsAmount ?? 0,
  shippingAmount: refund.shippingAmount ?? 0,
  taxAmount: refund.taxAmount ?? 0,
  taxRate: refund.taxRate ?? 0,
  amount: refund.amount ?? 0,
  status: refund.status,
  gatewayStatus: refund.gatewayStatus ?? '',
  failureReason: refund.failureReason ?? '',
  createdAtStr: formatCreatedAt(refund.createdAt),
  submittedAtStr: formatCreatedAt(refund.submittedAt ?? ''),
  processedAtStr: formatCreatedAt(refund.processedAt ?? ''),
  failedAtStr: formatCreatedAt(refund.failedAt ?? ''),
  updatedAtStr: formatCreatedAt(refund.updatedAt ?? ''),
});

// Newest attempt first, so the current refund leads the list.
const toRefunds = (refunds: ApiRefund[] | undefined): RmaRefund[] =>
  [...(refunds ?? [])]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(toRefund);

// One pickup run and what its driver reported. Each item check is matched to its line
// by the return item id so the report can name the product.
const toCollectionReport = (report: ApiCollectionReport, lines: RmaLine[]): RmaCollectionReport => ({
  driverName: report.driverName ?? '',
  outcome: report.isDenied
    ? 'refused'
    : report.isCompleted
      ? 'collected'
      : report.isStarted
        ? 'in_progress'
        : 'scheduled',
  scheduledForStr: formatDate(report.scheduledFor),
  completedAtStr: formatCreatedAt(report.completedAt ?? ''),
  deniedReason: report.deniedReason?.trim() ?? '',
  signedName: report.signedName?.trim() ?? '',
  collectedBy: report.collectedBy ?? '',
  checks: (report.checks ?? []).map((check) => ({
    title: lines.find((l) => l.itemId === check.returnItemId)?.title ?? '',
    quantityVerified: check.quantityVerified,
    serialVerified: check.serialVerified,
    reasonVerified: check.reasonVerified,
    packaging: check.packaging,
    condition: check.condition,
  })),
});

// Map one GET /product_returns row (product_return:read) to the view model.
// Each return line embeds its product and selected variant, and the return now
// carries the full order (customer, address, totals, dates).
export const mapApiProductReturn = (api: ApiProductReturn): RmaItem => {
  const lines = (api.returnItems ?? []).map(toLine);
  const itemCount = lines.reduce((sum, l) => sum + l.quantity, 0);
  const first = lines[0];
  const order = toOrder(api.returnOrder);

  // Value of the returned items (unit price × returned quantity). The base for the
  // refund; fees aren't exposed by the backend, so they stay zero.
  const returnedValue = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);

  return {
    id: api.uid,
    orderRef: order?.uid ?? '',
    customerName: order?.fullName || api.email,
    customerEmail: api.email,
    customerCity: order ? order.addressLines.join(', ') : '',
    customerSegment: '',
    lifetimeSpend: '',
    returnRate: '',
    totalReturns: '',
    itemTitle: first?.title ?? '',
    itemPrice: first?.unitPrice ?? 0,
    itemSku: '',
    itemSize: '',
    itemMaterial: '',
    itemImage: first?.variantImage || first?.productImage || '',
    carrier: '',
    slaRemaining: '',
    status: api.status,
    bay: '',
    condition: 'grade_a',
    packagingCheck: {
      packagingKept: false,
      returnCauseChecked: false,
      itemMatch: false,
    },
    dispositionRouting: '',
    customerNote: api.additionalDetails ?? '',
    originalPaid: order?.orderPrice ?? 0,
    logisticsFee: 0,
    restockingFee: 0,
    reimbursementTotal: returnedValue,
    payoutDestination: '',
    isStoreCreditBonusApplied: false,
    inspectorNote: api.returnNote?.trim() ?? '',
    refundType: api.refundtype,
    createdAtStr: formatCreatedAt(api.createdAt),
    itemCount,
    lines,
    order,
    totalToBeRefunded: api.totalToBeRefunded ?? null,
    completedAtStr: formatCreatedAt(api.completedAt ?? ''),
    completedByName: [api.completedBy?.firstName, api.completedBy?.lastName].filter(Boolean).join(' '),
    refunds: toRefunds(api.refunds),
    isDeniedCollection: api.isDeniedCollection === true,
    collectionReports: (api.collectionReports ?? []).map((r) => toCollectionReport(r, lines)),
    refusedCloseAvailableAt: api.refusedCloseAvailableAt ?? null,
    createdByAdminName: api.createdByAdminName?.trim() ?? '',
    facilityCollection: api.facilityCollection
      ? {
          collectedAtStr: formatCreatedAt(api.facilityCollection.collectedAt),
          collectedByName: api.facilityCollection.collectedByName ?? '',
        }
      : null,
    itemsVerification: api.itemsVerification
      ? {
          verifiedAtStr: formatCreatedAt(api.itemsVerification.verifiedAt),
          verifiedByName: api.itemsVerification.verifiedByName ?? '',
        }
      : null,
  };
};
