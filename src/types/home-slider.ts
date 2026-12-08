/** Mirrors api HomeSlider / HomeSliderService (/api/admin/home-sliders). */
export type HomeSliderPlatform = 'web' | 'mobile';
export type HomeSliderMode = 'products' | 'deals' | 'collections';

export const HOME_SLIDER_PLATFORMS: HomeSliderPlatform[] = ['web', 'mobile'];
export const HOME_SLIDER_MODES: HomeSliderMode[] = ['products', 'deals', 'collections'];
export const HOME_SLIDER_MAX_ITEMS = 12;
export const HOME_SLIDER_MIN_INTERVAL = 3;
export const HOME_SLIDER_MAX_INTERVAL = 15;

/** A picked item as the admin view lists it: what the slide shows, and whether the storefront shows it now. */
export interface HomeSliderItem {
  type: 'product' | 'deal' | 'collection';
  id: number;
  title: string | null;
  imageUrl: string | null;
  slug?: string | null;
  uid?: string | null;
  color?: string;
  price?: number | null;
  productCount?: number;
  endsAt?: string | null;
  visible: boolean;
  /** product_unavailable, deal_inactive, deal_upcoming, deal_ended or collection_inactive. */
  hiddenReason: string | null;
}

export interface HomeSlider {
  platform: HomeSliderPlatform;
  mode: HomeSliderMode;
  isActive: boolean;
  title: string | null;
  intervalSeconds: number;
  /** Picked ids, in slide order (products, deal campaigns or collections, per mode). */
  itemIds: number[];
  items: HomeSliderItem[];
  updatedAt: string | null;
  updatedBy: string | null;
}

export type HomeSliderPayload = Pick<HomeSlider, 'mode' | 'isActive' | 'title' | 'intervalSeconds' | 'itemIds'>;
