import type { GenerateProductImageVars } from '@/api/product/generate-image';
import type { ProductDetail } from '../../types';
import { isFashion } from './image-prompts';

const MAX_SPECS = 12;
const MAX_FEATURES = 6;

/** Laptop subcategories ("PC & Ultrabooks" in the store, French or English names), whose polish edits the wallpaper. */
const LAPTOP_PATTERN = /\b(ultrabooks?|laptops?|notebooks?|chromebooks?|macbooks?|(ordinateurs?|pc)\s+portables?)\b/i;

export const isLaptopSubcategory = (subcategory?: string): boolean => LAPTOP_PATTERN.test(subcategory ?? '');

/** What the polish request knows about the product, besides the picture and its title. */
export type PolishContext = Pick<
  GenerateProductImageVars,
  'brand' | 'category' | 'subcategory' | 'description' | 'features' | 'specs' | 'editWallpaper' | 'variantSpecs'
>;

const MAX_VARIANT_SPECS = 4;
// Electronics categories, and accessories outside fashion, whose variants show their specs on a card.
const TECH_CATEGORY_PATTERN = /^([ée]lectronique|ordinateur|jeux)/i;
const ACCESSORIES_PATTERN = /accessoire|accessor/i;

/**
 * A variant's specs for the card on its polished image: its title split into parts ("16 Go / 512 Go SSD"), for
 * electronics and accessories only. None when the title has no number (a colour alone is not a spec).
 */
export const variantSpecsFor = (variantTitle: string | undefined, category?: string, subcategory?: string): string[] => {
  const tech =
    TECH_CATEGORY_PATTERN.test(category ?? '') ||
    (ACCESSORIES_PATTERN.test(`${category ?? ''} ${subcategory ?? ''}`) && !isFashion(category, subcategory));
  if (!tech || !/\d/.test(variantTitle ?? '')) return [];
  return (variantTitle ?? '')
    .split(/\s*[/,|;]\s*|\s+-\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, MAX_VARIANT_SPECS);
};

export interface PolishProduct {
  brand?: string;
  description?: string;
  features?: string[];
  details?: ProductDetail[];
}

/**
 * The same product details the image helper sends with its main-image polish, so a picture polished from its own
 * button comes out the same. A laptop (from its subcategory) also gets the helper's "Edit wallpaper" treatment.
 */
export const buildPolishContext = (product: PolishProduct, category?: string, subcategory?: string): PolishContext => ({
  brand: product.brand?.trim() || undefined,
  category: category || undefined,
  subcategory: subcategory || undefined,
  description: product.description?.trim() || undefined,
  features: (product.features ?? [])
    .map((f) => f.trim())
    .filter(Boolean)
    .slice(0, MAX_FEATURES),
  // Fashion is shown, never annotated: no specs, like in the helper.
  specs: (isFashion(category, subcategory) ? [] : product.details ?? [])
    .filter((d) => d.name.trim() && d.value.trim())
    .slice(0, MAX_SPECS)
    .map((d) => `${d.name.trim()}: ${d.value.trim()}`),
  editWallpaper: isLaptopSubcategory(subcategory) || undefined,
});
