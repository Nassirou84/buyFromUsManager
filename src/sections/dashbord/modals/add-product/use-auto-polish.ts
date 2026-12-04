import { useRef, useState } from 'react';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { forEachWithLimit, polishUploadedImage } from './polish-variant-images';
import type { ProductImage, SetField } from './use-product-form';

const POLISH_CONCURRENCY = 3;

/**
 * Polishes images the admin uploads (a variant image, or new product photos) with the AI as soon as they are
 * picked. A result only replaces the upload if it is still in the form (not removed or replaced meanwhile);
 * a failure keeps the original upload and is listed in `failedVariantIds` / `failedImageUrls` so the image shows it.
 */
export interface AutoPolishUploads {
  polishingVariantIds: string[];
  polishingImageUrls: string[];
  /** Variants whose uploaded image the AI could not edit (cleared when a new image is uploaded for it). */
  failedVariantIds: string[];
  /** Blob urls of product photos the AI could not edit. */
  failedImageUrls: string[];
  isPolishing: boolean;
  polishVariantUpload: (id: string, file: File, title: string) => void;
  polishProductUploads: (uploads: ProductImage[], title: string) => void;
}

export function useAutoPolishUploads(setField: SetField): AutoPolishUploads {
  const { t } = useLocales();
  const [polishingVariantIds, setPolishingVariantIds] = useState<string[]>([]);
  // Product photos are tracked by their blob preview url, unique per upload.
  const [polishingImageUrls, setPolishingImageUrls] = useState<string[]>([]);
  const [failedVariantIds, setFailedVariantIds] = useState<string[]>([]);
  const [failedImageUrls, setFailedImageUrls] = useState<string[]>([]);
  // The latest upload per variant: a slower, older upload's failure must not flag the newer image.
  const latestVariantUpload = useRef(new Map<string, File>());

  const polishVariantUpload = (id: string, file: File, title: string): void => {
    latestVariantUpload.current.set(id, file);
    setPolishingVariantIds((prev) => [...prev, id]);
    setFailedVariantIds((prev) => prev.filter((p) => p !== id));
    polishUploadedImage(file, title)
      .then((polished) => {
        const image = URL.createObjectURL(polished);
        setField('variants', (prev) =>
          prev.map((v) => {
            if (v.id !== id || v.imageFile !== file) return v;
            if (v.image.startsWith('blob:')) URL.revokeObjectURL(v.image);
            return { ...v, image, imageFile: polished };
          }),
        );
        toast.success(t('variant_images_polished', { count: 1 }));
      })
      .catch(() => {
        if (latestVariantUpload.current.get(id) === file) setFailedVariantIds((prev) => [...prev, id]);
        toast.error(t('variant_images_polish_failed', { count: 1 }));
      })
      .finally(() => setPolishingVariantIds((prev) => prev.filter((p) => p !== id)));
  };

  const polishProductUploads = (uploads: ProductImage[], title: string): void => {
    const toPolish = uploads.filter((img): img is ProductImage & { file: File } => !!img.file);
    if (toPolish.length === 0) return;
    const urls = toPolish.map((img) => img.url);
    setPolishingImageUrls((prev) => [...prev, ...urls]);
    // A retry starts afresh: the photo is no longer flagged while it is edited again.
    setFailedImageUrls((prev) => prev.filter((u) => !urls.includes(u)));

    let polished = 0;
    let failed = 0;
    void forEachWithLimit(toPolish, POLISH_CONCURRENCY, async ({ url, file }) => {
      try {
        const result = await polishUploadedImage(file, title);
        const polishedUrl = URL.createObjectURL(result);
        polished++;
        setField('images', (prev) =>
          prev.map((img) => {
            if (img.url !== url) return img;
            URL.revokeObjectURL(url);
            return { url: polishedUrl, file: result };
          }),
        );
      } catch {
        failed++;
        setFailedImageUrls((prev) => [...prev, url]);
      } finally {
        setPolishingImageUrls((prev) => prev.filter((p) => p !== url));
      }
    }).then(() => {
      if (failed > 0) toast.error(t('product_images_polish_failed', { count: failed }));
      else if (polished > 0) toast.success(t('product_images_polished', { count: polished }));
    });
  };

  return {
    polishingVariantIds,
    polishingImageUrls,
    failedVariantIds,
    failedImageUrls,
    isPolishing: polishingVariantIds.length > 0 || polishingImageUrls.length > 0,
    polishVariantUpload,
    polishProductUploads,
  };
}
