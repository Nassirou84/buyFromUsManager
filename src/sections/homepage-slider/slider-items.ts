import type { DealCampaign } from '@/types/deal';
import type { ProductCollection } from '@/types/collection';
import type { HomeSliderItem, HomeSliderMode } from '@/types/home-slider';
import type { Product } from '@/types/product';
import { getCoverPhotoUrl } from '@/utils/cover-photo';

/** The slide type each showcase mode shows. */
export const MODE_ITEM_TYPE: Record<HomeSliderMode, HomeSliderItem['type']> = {
  products: 'product',
  deals: 'deal',
  collections: 'collection',
};

// Built the way the backend lists a picked item, so a just-picked one shows like a saved one.
export const productToItem = (product: Product): HomeSliderItem => ({
  type: 'product',
  id: product.id,
  uid: product.uid ?? null,
  slug: product.slug ?? null,
  title: product.title ?? null,
  imageUrl: getCoverPhotoUrl(product) ?? null,
  price: product.actualPrice ?? null,
  visible: product.isAvailable !== false,
  hiddenReason: product.isAvailable === false ? 'product_unavailable' : null,
});

export const dealToItem = (deal: DealCampaign): HomeSliderItem => ({
  type: 'deal',
  id: deal.id,
  slug: deal.slug,
  title: deal.title,
  imageUrl: deal.imageUrl,
  color: deal.color,
  endsAt: deal.endsAt,
  productCount: deal.productCount,
  visible: deal.status === 'live',
  hiddenReason: deal.status === 'live' ? null : `deal_${deal.status}`,
});

export const collectionToItem = (collection: ProductCollection): HomeSliderItem => ({
  type: 'collection',
  id: collection.id,
  slug: collection.slug,
  title: collection.title,
  imageUrl: collection.imageUrl,
  color: collection.color,
  productCount: collection.productCount,
  visible: collection.isActive,
  hiddenReason: collection.isActive ? null : 'collection_inactive',
});

/** Moves the item at `from` by `delta` places (-1 up, +1 down); out of range leaves the list as it is. */
export const moveItem = <T,>(items: T[], from: number, delta: number): T[] => {
  const to = from + delta;
  if (from < 0 || from >= items.length || to < 0 || to >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
};
