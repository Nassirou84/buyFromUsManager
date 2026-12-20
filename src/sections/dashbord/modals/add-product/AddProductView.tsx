'use client';

import React, { useEffect, useRef, useState } from 'react';
import { calculateRetailPrice } from '@/utils/flot-pricing';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import scrapeProductUrl from '@/api/product/scrape-product-url';
import { GET_SUMMARY_QUERY_KEY } from '@/api/product/get-summary';
import { useGetCategories } from '@/api/categories/get-all-categories';
import { Marketplace, ProductCondition } from '../../types';
import { ProductAddedFollowUp, isAutomobileCategory, type ProductAddedFollowUpProps } from '../related-products';
import { MARKETPLACE_LABELS, SIZE_TYPES, SizeType, STEP_ORDER, Step } from './constants';
import { ExtrasStep } from './ExtrasStep';
import { HelperMenu } from './HelperMenu';
import { ImageGenerationModal, type GeneratedImagesResult } from './ImageGenerationModal';
import { polishVariantImages, type VariantToPolish } from './polish-variant-images';
import { useAutoPolishUploads } from './use-auto-polish';
import { ReviewStep } from './ReviewStep';
import { SourceStep } from './SourceStep';
import { Stepper } from './Stepper';
import { buildProductFormData, useProductForm } from './use-product-form';
import usePostProduct from '@/api/product/post-product';
import { toast } from 'sonner';
import generateProductContent from '@/api/product/generate-product-content';
import generateProductFromTitle from '@/api/product/generate-product-from-title';
import { ProductVariant } from '../../types';

// `sourceIndex`: position, in the variants sent to the AI, of the variant this one was kept from.
type AiVariant = { title?: string; name?: string; price?: number; image?: string; sourceIndex?: number };

// AI generation refreshes variant content (titles) but must not clobber the price or
// image the user already set, and the image coming back from the AI is ignored. Keep
// each existing variant's price and image, matched by `sourceIndex` (the AI may drop or
// merge variants, so positions shift), else by title then position, falling back to the
// AI/usd price for genuinely new variants.
/** A variant's retail price from its source price with the Flot pricing method (the price as is when unusable). */
const variantRetail = (sourcePrice: number): number => calculateRetailPrice(sourcePrice)?.retail ?? sourcePrice;

const mergeAiVariants = (
  generated: AiVariant[],
  existing: ProductVariant[],
  fallbackPrice: number,
): ProductVariant[] =>
  generated.map((v, i) => {
    const title = String(v.title ?? v.name ?? '');
    const prior =
      typeof v.sourceIndex === 'number'
        ? existing[v.sourceIndex]
        : existing.find((e) => e.title && e.title.trim().toLowerCase() === title.trim().toLowerCase()) ??
          existing[i];
    return {
      id: `variant-${Date.now()}-${i}`,
      title,
      price: prior ? prior.price : variantRetail(Number(v.price ?? fallbackPrice ?? 0)),
      // Keep the original scraped source price so recalculation stays idempotent.
      sourcePrice: prior?.sourcePrice ?? Number(v.price ?? fallbackPrice ?? 0),
      image: prior?.image ?? '',
      ...(prior?.imageFile ? { imageFile: prior.imageFile } : {}),
    };
  });

const MARKETPLACES = Object.keys(MARKETPLACE_LABELS) as Marketplace[];
const toMarketplace = (seller?: string): Marketplace =>
  MARKETPLACES.find((m) => m === seller?.toLowerCase()) ?? 'other';
const toCondition = (condition?: string): ProductCondition =>
  (['new', 'used', 'refurbished'] as const).find((c) => c === condition?.toLowerCase()) ?? 'new';

// 'scrape' opens on the link step, 'manual' jumps straight to an empty form.
export type AddProductMode = 'scrape' | 'manual';

export const CATALOG_HREF = '/dashboard';
export const addProductHref = (mode: AddProductMode): string => `/dashboard/products/new?mode=${mode}`;

const STEP_ICONS: Record<Step, string> = {
  source: 'travel_explore',
  review: 'edit_note',
  extras: 'tune',
};

interface AddProductViewProps {
  initialMode?: AddProductMode;
}

export const AddProductView: React.FC<AddProductViewProps> = ({ initialMode = 'scrape' }) => {
  const { t } = useLocales();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { values, setField, patch } = useProductForm();
  const { mutateAsync: postProduct, isPending: isSaving } = usePostProduct();

  const [step, setStep] = useState<Step>(initialMode === 'manual' ? 'review' : 'source');
  const [isScraping, setIsScraping] = useState(false);
  const [sourceUrl, setSourceUrl] = useState('');
  const [scrapeError, setScrapeError] = useState(false);
  const [scrapedFrom, setScrapedFrom] = useState<{ url: string; sourceId: string } | null>(null);
  const [dataFromScrape, setDataFromScrape] = useState<any | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  // The product just published, for the related-products / compatible-vehicles follow-up.
  const [imageGenOpen, setImageGenOpen] = useState(false);
  const [polishingVariantIds, setPolishingVariantIds] = useState<string[]>([]);
  // Scraped variants whose image the AI could not edit (they keep the scraped image).
  const [failedScrapedVariantIds, setFailedScrapedVariantIds] = useState<string[]>([]);
  // Bumped on each scrape, so a previous scrape's polishing results are dropped.
  const polishRunRef = useRef(0);
  // Variant images and product photos the admin uploads are polished by the AI as soon as they are picked.
  const autoPolish = useAutoPolishUploads(setField);
  const [addedProduct, setAddedProduct] = useState<ProductAddedFollowUpProps['product']>(null);
  const { data: categories } = useGetCategories();

  // Sync step whenever initialMode changes
  useEffect(() => {
    setStep(initialMode === 'manual' ? 'review' : 'source');
  }, [initialMode]);

  const backToCatalog = (): void => router.push(CATALOG_HREF);

  // Polishes scraped variant images within the given scrape run; results of an older run are dropped.
  const runScrapedVariantPolish = (toPolish: VariantToPolish[], run: number): void => {
    void polishVariantImages(
      toPolish,
      (id, url, file) => {
        if (run !== polishRunRef.current) return;
        setField('variants', (prev) =>
          prev.map((v) => (v.id === id && v.image === url ? { ...v, image: URL.createObjectURL(file), imageFile: file } : v)),
        );
      },
      (id) => {
        if (run !== polishRunRef.current) return;
        setPolishingVariantIds((prev) => prev.filter((p) => p !== id));
      },
      (id) => {
        if (run !== polishRunRef.current) return;
        setFailedScrapedVariantIds((prev) => [...prev, id]);
      },
    ).then((failed) => {
      if (run !== polishRunRef.current) return;
      if (failed > 0) toast.error(t('variant_images_polish_failed', { count: failed }));
      else toast.success(t('variant_images_polished', { count: toPolish.length }));
    });
  };

  const variantPolishTitle = (variantTitle: string | undefined, productTitle: string): string =>
    [productTitle, variantTitle].filter(Boolean).join(' - ');

  // Each scraped variant image is downloaded and polished by the AI (resolution and shadows only, PNG/JPEG).
  // A result only replaces the image if the admin has not changed it meanwhile; failures keep the original.
  const polishScrapedVariantImages = (variants: ProductVariant[], productTitle: string): void => {
    const run = ++polishRunRef.current;
    const toPolish = variants
      .filter((v) => v.image)
      .map((v) => ({ id: v.id, url: v.image, title: variantPolishTitle(v.title, productTitle) }));
    setPolishingVariantIds(toPolish.map((v) => v.id));
    setFailedScrapedVariantIds([]);
    if (toPolish.length === 0) return;
    runScrapedVariantPolish(toPolish, run);
  };

  // Runs the AI edit again on a flagged variant image: an upload goes up again, a scraped image is downloaded again.
  const retryVariantImage = (id: string): void => {
    const variant = values.variants.find((v) => v.id === id);
    if (!variant?.image) return;
    const title = variantPolishTitle(variant.title, values.title);
    setFailedScrapedVariantIds((prev) => prev.filter((p) => p !== id));
    if (variant.imageFile) {
      autoPolish.polishVariantUpload(id, variant.imageFile, title);
      return;
    }
    setPolishingVariantIds((prev) => [...prev, id]);
    runScrapedVariantPolish([{ id, url: variant.image, title }], polishRunRef.current);
  };

  const handleScrape = async () => {
    setScrapeError(false);
    setIsScraping(true);
    try {
      const url = sourceUrl.trim();
      const data = await scrapeProductUrl(url);
      const variants: ProductVariant[] = (data.variants ?? []).map(
        (v: { title?: string; name?: string; price?: number; image?: unknown }, i: number) => ({
          id: `variant-${Date.now()}-${i}`,
          title: String(v.title ?? v.name ?? ''),
          // Retail from the Flot pricing method; the scraped price is kept as the variant's source price.
          price: variantRetail(Number(v.price ?? data.usdPrice ?? 0)),
          sourcePrice: Number(v.price ?? data.usdPrice ?? 0),
          image: typeof v.image === 'string' && /^https?:\/\//.test(v.image) ? v.image : '',
        }),
      );

      patch({
        title: data.title ?? '',
        brand: data.brand ?? '',
        description: data.description ?? '',
        seller: toMarketplace(data.seller),
        scrappingUrl: data.scrappingUrl ?? url,
        supplierInfo: toMarketplace(data.seller),
        productCondition: toCondition(data.productCondition),
        // The source cost is used as scraped (to the cent): the pricing method never changes it.
        usdPrice: Math.round((data.usdPrice ?? 0) * 100) / 100,
        available: data.isAvailable ?? true,
        acceptReturn: data.acceptReturn ?? true,
        sellerChoice: data.sellerChoice ?? false,
        primeDelivery: data.primeDelivery ?? false,
        returnPolicy: data.returnPolicy ?? '',
        customerSays: data.customerSays ?? '',
        overallRating: data.overallRating ?? 0,
        overallRatingsCounts: data.overallRatingsCounts ?? 0,
        images: (data.photos ?? [])
          .filter((p) => typeof p.url === 'string')
          .map((p) => ({ url: p.url })),
        details: (data.details ?? []).map((d: { type?: string; value?: string }) => ({ name: String(d.type ?? ''), value: String(d.value ?? '') })),
        features: data.features ?? [],
        // Scraped variant images show as is, then get swapped for their AI-polished version (below).
        variants,
      });
      polishScrapedVariantImages(variants, data.title ?? '');
      setDataFromScrape(data);
      setScrapedFrom({ url, sourceId: data.uid ?? String(data.id ?? '') });
      setStep('review');
    } catch {
      setScrapeError(true);
    } finally {
      setIsScraping(false);
    }
  };

  const handleManualStart = () => {
    polishRunRef.current++;
    setPolishingVariantIds([]);
    setFailedScrapedVariantIds([]);
    setScrapedFrom(null);
    setField('images', []);
    setField('details', []);
    setField('features', []);
    setField('variants', []);
    setStep('review');
  };

  const goBack = () => {
    const i = STEP_ORDER.indexOf(step);
    if (i > 0) setStep(STEP_ORDER[i - 1]);
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (polishingVariantIds.length > 0 || autoPolish.polishingVariantIds.length > 0) {
      toast.error(t('variant_images_still_polishing'));
      return;
    }
    if (autoPolish.polishingImageUrls.length > 0) {
      toast.error(t('product_images_still_polishing'));
      return;
    }
    if (values.sizeSupport && !values.sizeType) {
      toast.error(t('size_type_required'));
      return;
    }
    const formData = buildProductFormData(values);
    try {
      const created = await postProduct(formData);
      toast.success(t('productAdded'));
      // The catalog refetches on return so the new product shows up straight away.
      void queryClient.invalidateQueries({ queryKey: ['GET_ALL_PRODUCTS'] });
      void queryClient.invalidateQueries({ queryKey: GET_SUMMARY_QUERY_KEY });
      if (created?.uid) {
        // Offer to link related products (or compatible vehicles) before going back to the catalog.
        const categoryTitle = categories?.find((c) => c.id === values.category)?.title;
        setAddedProduct({
          uid: created.uid,
          title: created.title ?? values.title,
          isAutomobile: isAutomobileCategory(categoryTitle),
        });
      } else {
        backToCatalog();
      }
    } catch {
      toast.error(t('productAddFailed'));
    }
  };

  const handleGenerateWithAi = () => {
    if (!dataFromScrape) {
      if (!values.title) {
        toast.error(t('titleRequiredToGenerateContent'));
        return;
      }
      setAiLoading(true);
      generateProductFromTitle({ title: values.title })
        .then((data) => {
          patch({
            title: data.title ?? '',
            brand: data.brand ?? '',
            description: data.description ?? '',
            seller: toMarketplace(data.seller),
            scrappingUrl: '',
            supplierInfo: toMarketplace(data.seller),
            productCondition: toCondition(data.productCondition),
            customerSays: data.customerSays ?? '',
            overallRating: data.overallRating ?? 0,
            overallRatingsCounts: data.overallRatingsCounts ?? 0,
            details: (data.details ?? []).map((d: { type?: string; value?: string }) => ({ name: String(d.type ?? ''), value: String(d.value ?? '') })),
            features: data.features ?? [],
            variants: mergeAiVariants(data.variants ?? [], values.variants, data.usdPrice),
          });

          toast.success(t('productContentGeneratedSuccessfully'));
        }).catch((error) => {
          toast.error(t('productContentGenerationFailed'));
        })
        .finally(() => setAiLoading(false));
    } else {
      setAiLoading(true);
      // Send the current edited state (not the raw scrape) so edits made in the review
      // step are not lost. Scrape-only metadata (asin, urls, ids…) is carried through.
      const payload = {
        ...dataFromScrape,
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
        variants: values.variants.map((v) => ({ title: v.title, price: v.price })),
      };
      generateProductContent(payload)
        .then((data) => {

          patch({
            title: data.title ?? '',
            description: data.description ?? '',
            supplierInfo: toMarketplace(data.seller),
            returnPolicy: data.returnPolicy ?? '',
            customerSays: data.customerSays ?? '',
            details: (data.details ?? []).map((d: { type?: string; value?: string }) => ({ name: String(d.type ?? ''), value: String(d.value ?? '') })),
            features: data.features ?? [],
            variants: mergeAiVariants(data.variants ?? [], values.variants, data.usdPrice),
            // The AI merged variants differing only by size: sell it by size instead.
            ...(SIZE_TYPES.includes(data.sizeType) ? { sizeSupport: true, sizeType: data.sizeType as SizeType } : {}),
          });

          toast.success(t('productContentGeneratedSuccessfully'));
        }).catch((error) => {
          toast.error(t('productContentGenerationFailed'));
        })
        .finally(() => setAiLoading(false));
    }
  };

  // The polished photo takes the place of the one it was made from, as the cover; showcase shots go after.
  const applyGeneratedImages = ({ main, showcase, replaceUrl }: GeneratedImagesResult): void => {
    const rest = values.images.filter((img) => img.url !== replaceUrl);
    setField('images', main ? [main, ...rest, ...showcase] : [...rest, ...showcase]);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <button
          type="button"
          onClick={backToCatalog}
          className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#131b2e] hover:bg-[#eff4ff] dark:hover:bg-slate-800 text-[#0b1c30] dark:text-white text-[13px] rounded-lg shadow-2xs transition-all border border-[#e5eeff] dark:border-slate-700 font-medium shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <Icon name="arrow_back" className="text-[18px]" />
          <span>{t('back_to_catalog')}</span>
        </button>
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#eff4ff] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300 flex items-center justify-center font-bold shadow-2xs shrink-0">
            <Icon name={STEP_ICONS[step]} className="text-[24px]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-[#0b1c30] dark:text-white tracking-tight">
              {t('add_product_to_catalog')}
            </h1>
            <p className="text-[12.5px] text-[#565e74] dark:text-slate-400 mt-0.5">
              {t('add_product_process_note')}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#131b2e] rounded-2xl w-full p-5 sm:p-7 shadow-2xs border border-[#dce9ff] dark:border-slate-800 flex flex-col gap-5">
        <Stepper step={step} />

        {step === 'source' && (
          <SourceStep
            url={sourceUrl}
            isScraping={isScraping}
            hasError={scrapeError}
            onUrlChange={setSourceUrl}
            onScrape={handleScrape}
            onManual={handleManualStart}
            onCancel={backToCatalog}
          />
        )}

        {step === 'review' && (
          <ReviewStep
            values={values}
            setField={setField}
            scrapedUrl={scrapedFrom?.url}
            onBack={goBack}
            onNext={() => setStep('extras')}
            onCancel={backToCatalog}
            onGenerateWithAi={handleGenerateWithAi}
            aiLoading={aiLoading}
            onImagesUploaded={(uploaded) => autoPolish.polishProductUploads(uploaded, values.title)}
            polishingImageUrls={autoPolish.polishingImageUrls}
            failedImageUrls={autoPolish.failedImageUrls}
            onRetryImage={(image) => autoPolish.polishProductUploads([image], values.title)}
          />
        )}

        {step === 'extras' && (
          <ExtrasStep
            values={values}
            setField={setField}
            onBack={goBack}
            onSave={handleSave}
            onCancel={backToCatalog}
            isSaving={isSaving}
            polishingVariantIds={[...polishingVariantIds, ...autoPolish.polishingVariantIds]}
            failedVariantIds={[...failedScrapedVariantIds, ...autoPolish.failedVariantIds]}
            onRetryVariantImage={retryVariantImage}
            onVariantImageUploaded={(id, file) => {
              // A new image replaces the scraped one, so its failure no longer applies.
              setFailedScrapedVariantIds((prev) => prev.filter((p) => p !== id));
              autoPolish.polishVariantUpload(
                id,
                file,
                [values.title, values.variants.find((v) => v.id === id)?.title].filter(Boolean).join(' - '),
              );
            }}
          />
        )}
      </div>

      <ProductAddedFollowUp product={addedProduct} onDone={backToCatalog} />

      <HelperMenu onImageGeneration={() => setImageGenOpen(true)} />
      <ImageGenerationModal
        open={imageGenOpen}
        onClose={() => setImageGenOpen(false)}
        productImages={values.images}
        productTitle={values.title}
        categoryId={values.category}
        subCategoryId={values.subCategory}
        details={values.details}
        productBrand={values.brand}
        description={values.description}
        features={values.features}
        // On the link step the scrape would replace the images, so adding waits for the form.
        onApply={step === 'source' ? undefined : applyGeneratedImages}
      />
    </div>
  );
};
