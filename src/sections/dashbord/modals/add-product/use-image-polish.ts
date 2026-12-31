import { useRef, useState } from 'react';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { type ProductVariant } from '../../types';
import { useGetCategories } from '@/api/categories/get-all-categories';
import { forEachWithLimit, polishUploadedImage, polishVariantImage } from './polish-variant-images';
import { buildPolishContext, variantSpecsFor, type PolishContext, type PolishProduct } from './polish-context';
import type { ProductImage, SetField } from './use-product-form';

const POLISH_CONCURRENCY = 3;

/**
 * Polishes product photos and variant images with the AI when the admin asks for it: one picture, or all
 * of them at once. Nothing is polished automatically.
 *
 * - An uploaded picture goes up from memory; a scraped one is downloaded (or fetched by the backend).
 * - A result only replaces the picture if it is still the same one (not removed or replaced meanwhile).
 * - A failure keeps the original and flags the picture, so the admin can try again.
 * - Polished results are remembered by their url, so "Polish all" skips pictures already polished.
 */
export interface ImagePolish {
  /** Product photos being polished, by url (the url they had when polishing started). */
  polishingImageUrls: string[];
  /** Product photos the AI could not edit, by url. */
  failedImageUrls: string[];
  polishingVariantIds: string[];
  /** Variants whose current image the AI could not edit (a new image clears the flag). */
  failedVariantIds: string[];
  /** Urls of pictures produced by the AI (product photos and variant images). */
  polishedUrls: string[];
  isPolishing: boolean;
  /** Basic clean-up by the server instead of the AI: much faster, but no text translation. */
  quick: boolean;
  setQuick: (quick: boolean) => void;
  /** Polishes the given product photos (one, or every photo not polished yet). */
  polishImages: (images: ProductImage[], title: string) => void;
  /** Polishes the given variants' images (one, or every image not polished yet). */
  polishVariants: (variants: ProductVariant[], productTitle: string) => void;
  /** Forgets every flag and drops results still on the way (a new scrape or a fresh manual start). */
  reset: () => void;
}

const polishImage = (image: ProductImage, title: string, quick: boolean, context: PolishContext): Promise<File> =>
  image.file ? polishUploadedImage(image.file, title, quick, context) : polishVariantImage(image.url, title, quick, context);

/** The product the pictures belong to: its details go with every polish, like in the image helper. */
export interface ImagePolishProduct extends PolishProduct {
  category?: number;
  subCategory?: number;
}

export const variantPolishTitle = (productTitle: string, variantTitle?: string): string =>
  [productTitle, variantTitle].filter(Boolean).join(' - ');

export function useImagePolish(setField: SetField, variants: ProductVariant[], product: ImagePolishProduct = {}): ImagePolish {
  const { t } = useLocales();
  const { data: categories } = useGetCategories();
  const parent =
    categories?.find((c) => c.subcategories.some((sc) => sc.id === product.subCategory)) ??
    categories?.find((c) => c.id === product.category);
  const categoryTitle = parent?.title;
  const subcategoryTitle = parent?.subcategories.find((sc) => sc.id === product.subCategory)?.title;
  const context = buildPolishContext(product, categoryTitle, subcategoryTitle);
  const [polishingImageUrls, setPolishingImageUrls] = useState<string[]>([]);
  const [failedImageUrls, setFailedImageUrls] = useState<string[]>([]);
  const [polishingVariantIds, setPolishingVariantIds] = useState<string[]>([]);
  // Failures are recorded with the image that failed, so uploading another image clears the flag.
  const [failedVariants, setFailedVariants] = useState<{ id: string; image: string }[]>([]);
  const [polishedUrls, setPolishedUrls] = useState<string[]>([]);
  // Bumped by reset(): results of an earlier run are dropped.
  const runRef = useRef(0);
  const [quick, setQuick] = useState(false);

  const polishImages = (images: ProductImage[], title: string): void => {
    const toPolish = images.filter((img) => img.url && !polishingImageUrls.includes(img.url));
    if (toPolish.length === 0) return;
    const run = runRef.current;
    const urls = toPolish.map((img) => img.url);
    setPolishingImageUrls((prev) => [...prev, ...urls]);
    setFailedImageUrls((prev) => prev.filter((u) => !urls.includes(u)));

    let polished = 0;
    let failed = 0;
    void forEachWithLimit(toPolish, POLISH_CONCURRENCY, async (image) => {
      try {
        const result = await polishImage(image, title, quick, context);
        if (run !== runRef.current) return;
        const polishedUrl = URL.createObjectURL(result);
        polished++;
        setPolishedUrls((prev) => [...prev, polishedUrl]);
        setField('images', (prev) =>
          prev.map((img) => {
            if (img.url !== image.url) return img;
            if (img.file) URL.revokeObjectURL(img.url);
            return { url: polishedUrl, file: result };
          }),
        );
      } catch {
        if (run !== runRef.current) return;
        failed++;
        setFailedImageUrls((prev) => [...prev, image.url]);
      } finally {
        if (run === runRef.current) setPolishingImageUrls((prev) => prev.filter((p) => p !== image.url));
      }
    }).then(() => {
      if (run !== runRef.current) return;
      if (failed > 0) toast.error(t('product_images_polish_failed', { count: failed }));
      else if (polished > 0) toast.success(t('product_images_polished', { count: polished }));
    });
  };

  const polishVariants = (selected: ProductVariant[], productTitle: string): void => {
    const toPolish = selected.filter((v) => v.image && !polishingVariantIds.includes(v.id));
    if (toPolish.length === 0) return;
    const run = runRef.current;
    const ids = toPolish.map((v) => v.id);
    setPolishingVariantIds((prev) => [...prev, ...ids]);
    setFailedVariants((prev) => prev.filter((f) => !ids.includes(f.id)));

    let polished = 0;
    let failed = 0;
    void forEachWithLimit(toPolish, POLISH_CONCURRENCY, async ({ id, image, imageFile, title }) => {
      try {
        // Electronics variants with specs in their title get them on a small card at the bottom of the image.
        const variantSpecs = variantSpecsFor(title, categoryTitle, subcategoryTitle);
        const result = await polishImage({ url: image, file: imageFile }, variantPolishTitle(productTitle, title), quick, {
          ...context,
          variantSpecs: variantSpecs.length > 0 ? variantSpecs : undefined,
        });
        if (run !== runRef.current) return;
        const polishedUrl = URL.createObjectURL(result);
        polished++;
        setPolishedUrls((prev) => [...prev, polishedUrl]);
        setField('variants', (prev) =>
          prev.map((v) => {
            if (v.id !== id || v.image !== image) return v;
            if (v.image.startsWith('blob:')) URL.revokeObjectURL(v.image);
            return { ...v, image: polishedUrl, imageFile: result };
          }),
        );
      } catch {
        if (run !== runRef.current) return;
        failed++;
        setFailedVariants((prev) => [...prev, { id, image }]);
      } finally {
        if (run === runRef.current) setPolishingVariantIds((prev) => prev.filter((p) => p !== id));
      }
    }).then(() => {
      if (run !== runRef.current) return;
      if (failed > 0) toast.error(t('variant_images_polish_failed', { count: failed }));
      else if (polished > 0) toast.success(t('variant_images_polished', { count: polished }));
    });
  };

  const reset = (): void => {
    runRef.current++;
    setPolishingImageUrls([]);
    setFailedImageUrls([]);
    setPolishingVariantIds([]);
    setFailedVariants([]);
    setPolishedUrls([]);
  };

  return {
    polishingImageUrls,
    failedImageUrls,
    polishingVariantIds,
    failedVariantIds: variants
      .filter((v) => failedVariants.some((f) => f.id === v.id && f.image === v.image))
      .map((v) => v.id),
    polishedUrls,
    isPolishing: polishingImageUrls.length > 0 || polishingVariantIds.length > 0,
    polishImages,
    polishVariants,
    reset,
    quick,
    setQuick,
  };
}
