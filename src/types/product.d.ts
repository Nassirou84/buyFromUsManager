import Category, { Subcategory } from './category';

type Variant = {
  [key: string]: string | number;
}

type ProductDetail = {
  name: string;
  value: string;
};

type photo = {
  url: string;
  isCover?: boolean;
};

interface Product {
  '@id': string;
  '@type': string;
  id: number;
  title?: string;
  category?: Category;
  subcategory?: Subcategory;
  variants?: Variant[];
  createdAt?: string;
  updatedAt?: string;
  scrappingUrl?: string;
  seller?: string;
  brand?: string;
  photos?: photo[];
  description?: string;
  usdPrice?: number;
  isAvailable?: boolean;
  goodForAdd?: boolean;
  status?: string;
  uid?: string | null;
  viewCount?: number;
  lastScrappingAt?: string;
  productCondition?: string;
  acceptReturn?: boolean;
  returnPolicy?: string;
  overallRating?: number;
  overallRatingsCounts?: number;
  customerSays?: string | null;
  features?: string[];
  keywords?: string[];
  details?: ProductDetail[];
  slug?: string;
  actualPrice?: number;
  primeDelivery?: boolean;
  sellerChoice?: boolean;
  fullPrice?: number;
  showConditionChart?: boolean | null;
  sizeSupport?: boolean | null;
  sizeType?: 'clothing' | 'pants' | 'shoe' | 'baby_clothing' | 'kids_clothing' | 'kids_shoe' | null;
  extendedWarranty?: boolean | null;
}

export { Product, Variant };