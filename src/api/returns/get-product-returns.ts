import axios from "@/utils/axios";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

export const GET_PRODUCT_RETURNS_QUERY_KEY = 'GET_PRODUCT_RETURNS';

// Returns per page, as the backend paginates the collection. ProductReturn sets no
// custom paginationItemsPerPage, so API Platform's default (30) applies.
export const PRODUCT_RETURNS_PAGE_SIZE = 30;

// Backend lifecycle (App\Enumeration\ProductReturnStatusEnum). These are the exact
// stored values the `status` SearchFilter (exact) matches on.
// Inspection happens while a return is `collected`; approve / reject are per item decisions.
export type ProductReturnStatus = 'initiated' | 'collected' | 'completed';

export const PRODUCT_RETURN_STATUSES: ProductReturnStatus[] = ['initiated', 'collected', 'completed'];

// Resolution the customer asked for (App\Entity\ProductReturn::STORE_CREDIT / ::REFUND).
// Serialized under the `refundtype` key and matched by the `refundtype` exact filter.
export type RefundType = 'refund' | 'credit';

// Where a driver-collected return's items are (App\Filter\ProductReturnDropOffFilter, `dropOff`).
export type DropOffFilterValue = 'with_driver' | 'partial' | 'dropped_off';

// Selected variant snapshot copied from the basket at checkout (OrderItem.variant,
// a free-form JSON column). `title`/`name` hold the label, `image` the variant photo.
export interface ApiVariant {
  title?: string;
  name?: string;
  image?: string;
  price?: number;
  [key: string]: unknown;
}

// Product fields exposed to product_return:read (see Product entity groups).
export interface ApiReturnProduct {
  title?: string;
  brand?: string;
  seller?: string;
  slug?: string;
  uid?: string;
  actualPrice?: number;
  coverImage?: string | null;
}

// The ordered line a return references. Under product_return:read it now embeds the
// product, the quantity/unit price, the raw variant and its computed label.
export interface ApiReturnOrderItem {
  product?: ApiReturnProduct;
  quantity?: number;
  unitPrice?: number;
  variant?: ApiVariant | null;
  variantLabel?: string | null;
  // Serial number recorded at fulfillment (POST /order_items/add_serial_number).
  productSerialNumber?: string | null;
}

// One returned line: how many of which order item, and why.
export interface ApiProductReturnItem {
  id?: number;
  quantity?: number;
  reason?: string;
  orderItem?: ApiReturnOrderItem;
  // Inspection result (PATCH /product-returns/uid/{uid}/item/{itemId}/condition).
  itemCondition?: string | null;
  itemControls?: string[] | null;
  inspectedAt?: string | null;
  // Per-item decision (POST /product-returns/item/{itemId}/approve | /reject). Only
  // present once the backend adds `decision` / `decidedAt` to the product_return:read group.
  decision?: string | null;
  decidedAt?: string | null;
  // Driver run bringing a rejected item back to the customer
  // (POST /product-returns/item/{itemId}/send-back); null until sent back.
  redelivery?: ApiReturnItemRedelivery | null;
  // The driver's photo of the item at the facility and when it was dropped off
  // (POST /driver/actions/facility-drop-off/{id}); null until dropped off.
  dropOffPhoto?: string | null;
  droppedOffAt?: string | null;
}

export interface ApiReturnItemRedelivery {
  driverName?: string;
  isStarted?: boolean;
  isCompleted?: boolean;
  createdAt?: string | null;
  completedAt?: string | null;
}

// The driver's own check of one returned item at a pickup (AssignDelivery.collectionChecks).
// On a refused pickup the answers are recorded as given, so some can be false or null.
export interface ApiCollectionCheck {
  /** ProductReturnItem.id the answers are about. */
  returnItemId: number;
  quantityVerified: boolean;
  /** Null when the ordered item has no serial number to check. */
  serialVerified: boolean | null;
  reasonVerified: boolean;
  packaging: 'intact' | 'damaged' | 'missing' | null;
  condition: 'as_expected' | 'damaged' | null;
}

// One pickup run for the return and what its driver reported (ProductReturn.collectionReports,
// admin only). A pickup that isn't done yet has isCompleted false and no outcome.
export interface ApiCollectionReport {
  driverName: string;
  scheduledFor?: string | null;
  createdAt?: string | null;
  isStarted: boolean;
  isCompleted: boolean;
  completedAt?: string | null;
  /** The driver refused the pickup; the return stays initiated for a new pickup. */
  isDenied: boolean;
  deniedReason?: string | null;
  /** Who signed when the parcel was collected (null on a refusal). */
  signedName?: string | null;
  /** 'self' (the customer) or 'someone_else'. */
  collectedBy?: string | null;
  checks: ApiCollectionCheck[];
}

// The order the return belongs to. Now embedded under product_return:read with the
// delivery details, totals and dates (Order entity groups).
export interface ApiReturnOrder {
  id?: number;
  uid?: string;
  fullName?: string;
  phone?: string;
  street?: string;
  suite?: string;
  city?: string;
  state?: string;
  country?: string;
  orderPrice?: number;
  discount?: number;
  taxes?: number;
  shippingFee?: number;
  isPriority?: boolean;
  promoCode?: string | null;
  createdAt?: string;
  deliveredAt?: string | null;
}

// Gateway refund lifecycle (App\Entity\Refund::STATUS_*). processed and failed are final;
// needs_attention means the outcome is unknown and must be reconciled before any retry.
export type ApiRefundStatus = 'pending' | 'processing' | 'processed' | 'failed' | 'needs_attention';

// One gateway refund attempt for the return (App\Entity\Refund, product_return:read).
// Amounts are in the main currency unit. A failed attempt stays as-is; a retry is a
// new row with a new reference.
export interface ApiRefund {
  id?: number;
  /** Our reference, unique per attempt (RF-<return uid>-<n>). */
  reference: string;
  /** Paystack refund id; null until the gateway accepted the request. */
  refundTransactionNumber?: string | null;
  provider?: string;
  /** Channel of the original charge (card, mobile_money, ...). */
  channel?: string;
  /** Reference of the original gateway transaction being refunded. */
  transactionReference?: string;
  currency?: string;
  itemsAmount: number;
  shippingAmount: number;
  taxAmount: number;
  /** Tax rate (percent) of the original payment. */
  taxRate?: number;
  /** items + shipping + tax. */
  amount: number;
  reason?: string;
  note?: string | null;
  status: ApiRefundStatus;
  /** Raw status last reported by the gateway. */
  gatewayStatus?: string | null;
  failureReason?: string | null;
  createdAt: string;
  submittedAt?: string | null;
  processedAt?: string | null;
  failedAt?: string | null;
  updatedAt?: string | null;
}

// Admin who closed the case (User fields exposed to product_return:read).
export interface ApiReturnUser {
  firstName?: string | null;
  lastName?: string | null;
}

// Shape of one item in GET /product_returns (normalizationContext product_return:read).
export interface ApiProductReturn {
  id?: number;
  uid: string;
  status: ProductReturnStatus;
  refundtype: RefundType;
  email: string;
  createdAt: string;
  additionalDetails: string | null;
  returnOrder?: ApiReturnOrder;
  returnItems?: ApiProductReturnItem[];
  // Inspector note (POST /product-returns/uid/{uid}/add-note). Only present once the
  // backend adds `returnNote` to the product_return:read group.
  returnNote?: string | null;
  // Set when the case is closed (POST /product-returns/{uid}/complete): the amount owed
  // for the approved lines, when and by whom it was completed, and the gateway refunds.
  totalToBeRefunded?: number | null;
  completedAt?: string | null;
  completedBy?: ApiReturnUser | null;
  refunds?: ApiRefund[];
  // Admin only: a driver refused a pickup of this return, and every pickup's driver report
  // (oldest first). Also sent by the fleet's awaiting-collection list.
  isDeniedCollection?: boolean;
  collectionReports?: ApiCollectionReport[];
  // Admin only: when a return whose pickup was refused can be closed without a refund
  // (14 days after the latest refusal). Null when it isn't waiting after a refusal.
  refusedCloseAvailableAt?: string | null;
  // Admin only: the customer brought the parcel to the facility; who collected it and when.
  facilityCollection?: { collectedAt: string; collectedByName: string } | null;
  // Admin only: who checked the returned items against the order (serial numbers) before inspection.
  itemsVerification?: { verifiedAt: string; verifiedByName: string } | null;
  // Admin only: the admin who opened the return for the customer (null when opened on the storefront).
  createdByAdminName?: string | null;
}

// API Platform admin collection: GET /product_returns (product_return:read).
// `status` and `refundtype` are exact SearchFilters; passing several statuses issues
// an IN query (status[]=a&status[]=b). `keyword` is a partial, case-insensitive match
// on the return uid or its order uid (App\Filter\ProductReturnKeywordFilter). `dropOff` keeps the
// returns whose items are all dropped off at the facility, only some, or still with the driver.
export const getProductReturns = async (
  page: number,
  status?: ProductReturnStatus[],
  refundType?: RefundType,
  keyword?: string,
  dropOff?: DropOffFilterValue,
): Promise<{ returns: ApiProductReturn[]; totalItems: number }> => {
  const response = await axios.get('/product_returns', {
    params: {
      page,
      ...(status && status.length ? { status } : {}),
      ...(refundType ? { refundtype: refundType } : {}),
      ...(keyword ? { keyword } : {}),
      ...(dropOff ? { dropOff } : {}),
    },
  });
  return {
    returns: response.data['member'] ?? [],
    totalItems: response.data['totalItems'] ?? 0,
  };
};

const useGetProductReturns = (
  page = 1,
  status?: ProductReturnStatus[],
  refundType?: RefundType,
  keyword?: string,
  dropOff?: DropOffFilterValue,
) =>
  useQuery({
    queryKey: [GET_PRODUCT_RETURNS_QUERY_KEY, page, status ?? null, refundType ?? null, keyword ?? '', dropOff ?? null],
    queryFn: () => getProductReturns(page, status, refundType, keyword, dropOff),
    placeholderData: keepPreviousData,
  });

export default useGetProductReturns;
export { useGetProductReturns };
