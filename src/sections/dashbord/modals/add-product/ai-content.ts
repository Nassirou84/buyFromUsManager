import { calculateRetailPrice } from '@/utils/flot-pricing';
import type { ProductVariant } from '../../types';
import type { ProductFormValues } from './use-product-form';

// `sourceIndex`: position, in the variants sent to the AI, of the variant this one was kept from.
export type AiVariant = { title?: string; name?: string; price?: number; image?: string; sourceIndex?: number };

/** What "Generate and translate with AI" returns (GeminiService::generateProductContentFor); any key may be missing. */
export interface AiContentResponse {
  title?: string;
  description?: string;
  returnPolicy?: string;
  customerSays?: string;
  details?: Array<{ type?: string; value?: string }>;
  features?: string[];
  variants?: AiVariant[];
  sizeType?: string | null;
}

/** A variant's retail price from its source price with the Flot pricing method (the price as is when unusable). */
export const variantRetail = (sourcePrice: number): number => calculateRetailPrice(sourcePrice)?.retail ?? sourcePrice;

// AI generation refreshes variant content (titles) but must not clobber the price or
// image the user already set, and the image coming back from the AI is ignored. Keep
// each existing variant's price and image, matched by `sourceIndex` (the AI may drop or
// merge variants, so positions shift), else by title then position, falling back to the
// AI/usd price for genuinely new variants. A kept variant keeps its id too, so a saved
// product's variants stay the same variants (each id is used once).
export const mergeAiVariants = (
  generated: AiVariant[],
  existing: ProductVariant[],
  fallbackPrice: number,
): ProductVariant[] => {
  const usedIds = new Set<string>();
  return generated.map((v, i) => {
    const title = String(v.title ?? v.name ?? '');
    const prior =
      typeof v.sourceIndex === 'number'
        ? existing[v.sourceIndex]
        : existing.find((e) => e.title && e.title.trim().toLowerCase() === title.trim().toLowerCase()) ??
          existing[i];
    const id = prior && !usedIds.has(prior.id) ? prior.id : `variant-${Date.now()}-${i}`;
    usedIds.add(id);
    return {
      id,
      title,
      price: prior ? prior.price : variantRetail(Number(v.price ?? fallbackPrice ?? 0)),
      // Keep the original scraped source price so recalculation stays idempotent.
      sourcePrice: prior?.sourcePrice ?? Number(v.price ?? fallbackPrice ?? 0),
      ...(prior?.sourceId ? { sourceId: prior.sourceId } : {}),
      image: prior?.image ?? '',
      ...(prior?.imageFile ? { imageFile: prior.imageFile } : {}),
    };
  });
};

/**
 * What "Generate and translate with AI" sends: the form's current state (so edits are not lost), over `base`
 * (a scrape's raw data, whose scrape-only metadata such as asin, urls and ids is carried through).
 */
export const buildAiContentPayload = (values: ProductFormValues, base: object = {}): Record<string, unknown> => ({
  ...base,
  title: values.title,
  brand: values.brand,
  description: values.description,
  seller: values.seller,
  productCondition: values.productCondition,
  usdPrice: values.usdPrice,
  returnPolicy: values.returnPolicy,
  customerSays: values.customerSays,
  overallRating: values.overallRating,
  overallRatingsCounts: values.overallRatingsCounts,
  details: values.details.map((d) => ({ type: d.name, value: d.value })),
  features: values.features,
  // `image` tells the AI which variants carry a picture, so merging sizes keeps them.
  variants: values.variants.map((v) => ({
    title: v.title,
    price: v.price,
    ...(v.image || v.imageFile ? { image: v.imageFile ? `upload:${v.id}` : v.image } : {}),
  })),
});
