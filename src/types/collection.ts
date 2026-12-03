/** A merchandising collection (api ProductCollection, /api/admin/collections). */
export interface ProductCollection {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string | null;
  /** Hex colour, e.g. "#004AC6". */
  color: string;
  isActive: boolean;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export type ProductCollectionPayload = Pick<ProductCollection, 'title' | 'description' | 'imageUrl' | 'color' | 'isActive'>;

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
