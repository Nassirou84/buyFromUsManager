export interface SubCategory {
  id: number;
  title: string;
  icon: string;
  description: string;
  productLength: number;
  createdAt: string;
  markup: number;
  /** Default keywords (tags) a new product of this subcategory starts with. */
  keywords?: string[];
}

export interface Category {
  '@id': string;
  '@type': string;
  id: number;
  title: string;
  icon: string;
  description: string;
  productLength: number;
  createdAt: string;
  subcategories: SubCategory[];
}