export type DealStatus = 'inactive' | 'upcoming' | 'live' | 'ended';

/** A deal campaign (api DealCampaign, /api/admin/deals). */
export interface DealCampaign {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  /** Hex colour, e.g. "#E11D48". */
  color: string;
  /** ISO dates. */
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  status: DealStatus;
  productCount: number;
  /** Storefront views of the campaign, one per visitor per 30 min. */
  clickCount: number;
  /** Times its products were put in a basket at the deal price. */
  basketAddCount: number;
  /** Paid order lines bought at its deal prices. */
  purchaseCount: number;
  /** Units paid at its deal prices. */
  soldQuantity: number;
  createdAt: string;
  updatedAt: string;
}

export type DealCampaignPayload = Pick<DealCampaign, 'title' | 'description' | 'imageUrl' | 'color' | 'startsAt' | 'endsAt' | 'isActive'>;

/** A product of a deal, as /api/admin/deals/{id}/products lists it. */
export interface DealProduct {
  id: number;
  uid: string | null;
  title: string | null;
  coverImage: string | null;
  category: string | null;
  subcategory: string | null;
  isAvailable: boolean;
  /** Normal price; it never changes with the deal. */
  actualPrice: number | null;
  dealPrice: number | null;
  discountPercent: number;
  quantityLimit: number | null;
  soldQuantity: number;
  /** Paid order lines bought at the deal price (soldQuantity counts their units). */
  purchaseCount: number;
  /** Times the product was put in a basket at the deal price, and the units. */
  basketAddCount: number;
  basketAddQuantity: number;
  remainingQuantity: number | null;
  /** Largest discount that still covers the product's cost. */
  maxDiscountWithoutLoss: number;
  allowLoss: boolean;
  belowCost: boolean;
}

export interface DealProductSettings {
  discountPercent?: number;
  quantityLimit?: number | null;
  allowLoss?: boolean;
}

/** An error of the deal products endpoints: {"error": code, ...context}. */
export interface DealError {
  error?: string;
  maxDiscountWithoutLoss?: number;
  campaign?: { id: number; title: string };
  min?: number;
  max?: number;
}
