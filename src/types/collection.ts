/** standard: the storefront's collections; gift: shown with their products in the app's Discover > Gifts section. */
export const COLLECTION_TYPES = ['standard', 'gift'] as const;
export type CollectionType = (typeof COLLECTION_TYPES)[number];

/** A merchandising collection (api ProductCollection, /api/admin/collections). */
export interface ProductCollection {
  id: number;
  /** Public URL part, made from the title on creation and kept afterwards; null until the backfill for old ones. */
  slug: string | null;
  type: CollectionType;
  title: string;
  description: string | null;
  imageUrl: string | null;
  /** Hex colour, e.g. "#004AC6". */
  color: string;
  isActive: boolean;
  /** Shown on the storefront's homepage (while also active). */
  displayOnHomePage: boolean;
  /** Storefront views of the collection, one per visitor per 30 min. */
  clickCount: number;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export type ProductCollectionPayload = Pick<ProductCollection, 'type' | 'title' | 'description' | 'imageUrl' | 'color' | 'isActive' | 'displayOnHomePage'>;

/** A product of a collection, as /api/admin/collections/{id}/products lists it (in the order it was added). */
export interface CollectionProduct {
  id: number;
  uid: string | null;
  title: string | null;
  slug: string | null;
  coverImage: string | null;
  actualPrice: number | null;
  isAvailable: boolean;
  category: string | null;
  subcategory: string | null;
  position: number;
  addedAt: string;
}
