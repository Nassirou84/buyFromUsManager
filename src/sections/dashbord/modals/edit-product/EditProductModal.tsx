import React, { useState } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useEditProduct } from '@/api/product/edit-product';
import { GET_SUMMARY_QUERY_KEY } from '@/api/product/get-summary';
import useLocales from '@/locales/use-locales';
import { Product } from '@/types/product';
import { Marketplace, ProductCondition } from '../../types';
import generateProductContent from '@/api/product/generate-product-content';
import { SIZE_TYPES, Step } from '../add-product/constants';
import { buildAiContentPayload, mergeAiVariants, type AiContentResponse } from '../add-product/ai-content';
import { ExtrasStep } from '../add-product/ExtrasStep';
import { HelperMenu } from '../add-product/HelperMenu';
import { ImageGenerationModal, withGeneratedImages } from '../add-product/ImageGenerationModal';
import { ModalHeader } from '../add-product/ModalHeader';
import { ReviewStep } from '../add-product/ReviewStep';
import { Stepper } from '../add-product/Stepper';
import { isValidSupplierLink, ProductFormValues, useProductForm } from '../add-product/use-product-form';
import { useImagePolish } from '../add-product/use-image-polish';

const EDIT_STEPS: Step[] = ['review', 'extras'];
const MARKETPLACES: Marketplace[] = ['amazon', 'ebay', 'bestbuy', 'walmart', 'other'];
const CONDITIONS: ProductCondition[] = ['new', 'used', 'refurbished'];

// Seeds the shared product form from an existing catalog product (no scraping involved).
const toFormValues = (product: Product): Partial<ProductFormValues> => ({
  title: product.title ?? '',
  brand: product.brand ?? '',
  productCondition: CONDITIONS.find((c) => c === product.productCondition?.toLowerCase()) ?? 'new',
  category: product.category?.id ?? 0,
  subCategory: product.subcategory?.id ?? 0,
  seller: MARKETPLACES.find((m) => m === product.seller?.toLowerCase()) ?? 'other',
  scrappingUrl: product.scrappingUrl ?? '',
  // Products saved before the field existed fall back to their scraped url.
  currentSupplierLink: product.currentSupplierLink ?? product.scrappingUrl ?? '',
  sellerAsin: product.sellerAsin ?? '',
  usdPrice: product.usdPrice ?? 0,
  retailPrice: product.fullPrice ?? 0,
  description: product.description ?? '',
  available: product.isAvailable ?? true,
  acceptReturn: product.acceptReturn ?? false,
  sellerChoice: product.sellerChoice ?? false,
  primeDelivery: product.primeDelivery ?? false,
  showConditionChart: product.showConditionChart ?? false,
  extendedWarranty: product.extendedWarranty ?? false,
  sizeSupport: product.sizeSupport ?? false,
  sizeType: product.sizeType ?? '',
  returnPolicy: product.returnPolicy ?? '',
  customerSays: product.customerSays ?? '',
  overallRating: product.overallRating ?? 0,
  overallRatingsCounts: product.overallRatingsCounts ?? 0,
  // The form and the API both treat the first image as the cover, but photos come back in storage order
  // (the cover can be last), so the cover is moved to the front. The rest keep their order.
  images: (product.photos ?? [])
    .filter((p) => !!p?.url)
    .sort((a, b) => Number(Boolean(b.isCover)) - Number(Boolean(a.isCover)))
    .map((p) => ({ url: p.url })),
  details: (product.details ?? []).map((d) => ({ name: d.name, value: d.value })),
  features: [...(product.features ?? [])],
  keywords: [...(product.keywords ?? [])],
  variants: (product.variants ?? []).map((v, i) => ({
    id: String(v.id ?? `variant-${product.id}-${i}`),
    title: String(v.title ?? v.name ?? ''),
    price: Number(v.price ?? 0),
    image: String(v.image ?? v.photo ?? ''),
    sourcePrice: product.variantSourcePrices?.[String(v.id ?? `variant-${product.id}-${i}`)],
    sourceId: product.variantSourceIds?.[String(v.id ?? `variant-${product.id}-${i}`)],
  })),
});

// New uploads are sent to the api as data URIs; their `url` is only a local blob preview.
const fileToDataUri = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

interface EditProductModalProps {
  product: Product;
  onClose: () => void;
}

// Mount it with `key={product.id}` so the form is seeded from the right product.
export const EditProductModal: React.FC<EditProductModalProps> = ({ product, onClose }) => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  const { mutateAsync: updateProduct, isPending } = useEditProduct();
  const { values, setField, patch } = useProductForm(toFormValues(product));
  const [step, setStep] = useState<Step>('review');
  const [aiLoading, setAiLoading] = useState(false);
  const [imageGenOpen, setImageGenOpen] = useState(false);
  // Product photos and variant images are polished by the AI only when the admin asks (per picture or all).
  const imagePolish = useImagePolish(setField, values.variants, values);

  // Rewrites the product's text in French from what the form holds now. Only the content changes: the brand, seller,
  // supplier, prices and images stay, and a field the AI leaves out keeps its current value.
  const handleGenerateWithAi = (): void => {
    if (!values.title.trim()) {
      toast.error(t('titleRequiredToGenerateContent'));
      return;
    }
    setAiLoading(true);
    generateProductContent(buildAiContentPayload(values))
      .then((data: AiContentResponse) => {
        const sizeType = SIZE_TYPES.find((type) => type === data.sizeType);
        patch({
          title: data.title || values.title,
          description: data.description ?? values.description,
          returnPolicy: data.returnPolicy ?? values.returnPolicy,
          customerSays: data.customerSays ?? values.customerSays,
          ...(data.details ? { details: data.details.map((d) => ({ name: String(d.type ?? ''), value: String(d.value ?? '') })) } : {}),
          ...(data.features ? { features: data.features } : {}),
          ...(data.variants ? { variants: mergeAiVariants(data.variants, values.variants, values.usdPrice) } : {}),
          // The AI merged variants differing only by size: sell it by size instead.
          ...(sizeType ? { sizeSupport: true, sizeType } : {}),
        });
        toast.success(t('productContentGeneratedSuccessfully'));
      })
      .catch(() => toast.error(t('productContentGenerationFailed')))
      .finally(() => setAiLoading(false));
  };

  const editProduct = async () => {
    const title = values.title.trim();
    if (!title) {
      toast.error(t('titleRequired'));
      return;
    }
    if (!(values.usdPrice > 0) || !(values.retailPrice > 0)) {
      toast.error(t('priceRequired'));
      return;
    }
    if (imagePolish.polishingVariantIds.length > 0) {
      toast.error(t('variant_images_still_polishing'));
      return;
    }
    if (imagePolish.polishingImageUrls.length > 0) {
      toast.error(t('product_images_still_polishing'));
      return;
    }
    if (values.sizeSupport && !values.sizeType) {
      toast.error(t('size_type_required'));
      return;
    }
    if (!isValidSupplierLink(values.currentSupplierLink)) {
      toast.error(t('current_supplier_link_required'));
      setStep('review');
      return;
    }
    if (values.variants.some((v) => !v.title.trim() || !(Number(v.price) >= 0))) {
      toast.error(t('variantsInvalid'));
      return;
    }

    // Drop half-filled rows the user left empty
    const details = values.details
      .map((d) => ({ name: d.name.trim(), value: d.value.trim() }))
      .filter((d) => d.name || d.value);
    if (details.some((d) => !d.name || !d.value)) {
      toast.error(t('detailsInvalid'));
      return;
    }
    const features = values.features.map((f) => f.trim()).filter(Boolean);

    const { images, variants, supplierInfo, category, ...rest } = values;
    try {
      const data = {
        ...rest,
        // The api rejects an unknown category, so only send it when one is set.
        ...(category ? { category } : {}),
        title,
        currentSupplierLink: values.currentSupplierLink.trim(),
        sellerAsin: values.sellerAsin.trim(),
        details,
        features,
        images: await Promise.all(
          images.map(async (img) => ({ url: img.file ? await fileToDataUri(img.file) : img.url })),
        ),
        variants: await Promise.all(
          variants.map(async (v) => ({
            id: v.id,
            title: v.title.trim(),
            price: v.price,
            image: v.imageFile ? await fileToDataUri(v.imageFile) : v.image,
          })),
        ),
        // Apart from `variants`, which the store shows to shoppers. JSON.stringify drops the unknown ones.
        variantSourcePrices: Object.fromEntries(variants.map((v) => [v.id, v.sourcePrice])),
        variantSourceIds: Object.fromEntries(variants.map((v) => [v.id, v.sourceId])),
      };
      await updateProduct({ productUid: product.uid ?? String(product.id), data });
    } catch {
      toast.error(t('productUpdateFailed'));
      return;
    }

    queryClient.invalidateQueries({ queryKey: ['GET_ALL_PRODUCTS'] });
    queryClient.invalidateQueries({ queryKey: GET_SUMMARY_QUERY_KEY });
    toast.success(t('productUpdated'));
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 md:p-6"
    >
      <div className="bg-white dark:bg-[#131b2e] rounded-2xl max-w-4xl lg:max-w-5xl w-full p-5 sm:p-7 shadow-2xl border border-[#dce9ff] dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150 flex flex-col gap-5 max-h-[92vh] overflow-y-auto">
        <ModalHeader
          step={step}
          title={t('edit_product')}
          description={product.title}
          onClose={onClose}
        />
        <Stepper step={step} steps={EDIT_STEPS} />

        {step === 'review' && (
          <ReviewStep
            values={values}
            setField={setField}
            onNext={() => setStep('extras')}
            onCancel={onClose}
            preserveInitialPricing
            imagePolish={imagePolish}
            onGenerateWithAi={handleGenerateWithAi}
            aiLoading={aiLoading}
          />
        )}

        {step === 'extras' && (
          <ExtrasStep
            values={values}
            setField={setField}
            onBack={() => setStep('review')}
            onSave={editProduct}
            onCancel={onClose}
            submitLabel={t('save_changes')}
            isSaving={isPending}
            imagePolish={imagePolish}
          />
        )}
      </div>
      {/* Inside the overlay, so it sits above it. Same image helper as on the add-product page. */}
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
        onApply={(result) => setField('images', withGeneratedImages(values.images, result))}
      />
    </div>
  );
};
