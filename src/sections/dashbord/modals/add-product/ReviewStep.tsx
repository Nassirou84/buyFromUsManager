import React, { useEffect } from 'react';
import { useGetCategories } from '@/api/categories/get-all-categories';
import { KeywordsInput } from '@/sections/dashbord/components/common/KeywordsInput';
import { switchSubcategoryKeywords } from './keywords';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Input } from '@/components/ui/input';
import { SelectInput } from '@/components/ui/select-input';
import { Marketplace, ProductCondition } from '../../types';
import { SECONDARY_BTN_CLASS, SIZE_TYPES, SizeType, TITLE_CHAR_LIMIT } from './constants';
import type { ImagePolish } from './use-image-polish';
import { ImagePicker } from './ImagePicker';
import { PricingCalculator } from './PricingCalculator';
import { calculateRetailPrice } from '@/utils/flot-pricing';
import { asinFromAmazonUrl } from '@/utils/amazon-asin';
import { StepFooter } from './StepFooter';
import { StockToggle } from './StockToggle';
import { isValidSupplierLink, ProductFormValues, SetField } from './use-product-form';
import { Product } from '@/types/product';

interface ReviewStepProps {
  values: ProductFormValues;
  setField: SetField;
  scrapedUrl?: string;
  onBack?: () => void;
  onNext: () => void;
  onCancel: () => void;
  onGenerateWithAi?: () => void;
  aiLoading?: boolean;
  // Edit mode: keep the stored retail price until the subcategory is changed
  preserveInitialPricing?: boolean;
  submitLabel?: string;
  /** AI polishing of the product photos (per photo and "Polish all"); no polish buttons without it. */
  imagePolish?: ImagePolish;
}

export const ReviewStep: React.FC<ReviewStepProps> = ({
  values,
  setField,
  scrapedUrl,
  onBack,
  onNext,
  onCancel,
  onGenerateWithAi,
  aiLoading = false,
  preserveInitialPricing = false,
  submitLabel,
  imagePolish,
}) => {
  const { t } = useLocales();
  // The supplier link error shows once the admin leaves the field or tries to continue.
  const [supplierLinkTouched, setSupplierLinkTouched] = React.useState(false);
  const supplierLinkError = !values.currentSupplierLink.trim()
    ? t('current_supplier_link_required')
    : !isValidSupplierLink(values.currentSupplierLink)
      ? t('current_supplier_link_invalid')
      : undefined;
  // The ASIN in the supplier link (else the scraped link) when it is an Amazon product page.
  const linkAsin = asinFromAmazonUrl(values.currentSupplierLink) || asinFromAmazonUrl(values.scrappingUrl);

  const { data: categories } = useGetCategories();

  const [subcategories, setSubcategories] = React.useState<{ value: string; label: string }[]>([]);

  const applyRetail = (newRetail: number) => {
    setField('retailPrice', newRetail);

    // Scale variant prices by the same proportion as the retail price change
    const oldRetail = values.retailPrice;
    if (oldRetail > 0 && newRetail !== oldRetail && values.variants.length > 0) {
      const ratio = newRetail / oldRetail;
      setField('variants', values.variants.map((v) => ({
        ...v,
        price: Math.ceil(Number(v.price) * ratio),
      })));
    }
  };

  // A new source cost sets the retail price from the Flot pricing method (utils/flot-pricing). Variants keep
  // their prices; "Recalculate variant prices" reprices them from their own source price.
  const updateCost = (newCost: number) => {
    setField('usdPrice', newCost);
    const pricing = calculateRetailPrice(newCost);
    if (pricing) setField('retailPrice', pricing.retail);
  };

  // A new listing is priced as soon as its source cost is known (scraped or typed). When editing
  // (preserveInitialPricing) the saved price is kept until the admin changes the cost.
  useEffect(() => {
    if (preserveInitialPricing) return;
    const pricing = calculateRetailPrice(values.usdPrice);
    if (pricing) setField('retailPrice', pricing.retail);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reprice only when the cost changes
  }, [values.usdPrice, preserveInitialPricing]);

  // Picking a subcategory brings its default keywords (removable), keeping the ones the admin added.
  const keywordsOf = (id: number): string[] =>
    categories?.flatMap((c) => c.subcategories).find((sc) => sc.id === id)?.keywords ?? [];
  const changeSubcategory = (next: number): void => {
    const previous = values.subCategory;
    setField('subCategory', next);
    setField('keywords', (current) => switchSubcategoryKeywords(current, keywordsOf(previous), keywordsOf(next)));
  };

  useEffect(() => {
    let subCategories: { value: string; label: string }[] = [];
    if (values.category) {
      subCategories = categories?.find((c) => c.id === values.category)?.subcategories.map((sc) => ({ value: String(sc.id), label: sc.title })) || [];
    } else {
      subCategories = categories?.flatMap((c) => (
        c.subcategories.map((sc) => ({ value: String(sc.id), label: sc.title }))
      )) || [];
    }
    setSubcategories(subCategories);
  }, [values.category, categories]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (supplierLinkError) {
          setSupplierLinkTouched(true);
          return;
        }
        onNext();
      }}
      className="flex flex-col gap-5"
    >
      {scrapedUrl && (
        <div className="flex items-center gap-2 p-2.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-[12px] text-emerald-800 dark:text-emerald-300">
          <Icon name="check" className="text-[16px] flex-shrink-0" />
          <span className="flex-1 min-w-0 truncate">{t('scraped_review_notice', { url: scrapedUrl })}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Product Specifications & Pricing */}
        <div className="lg:col-span-7 flex flex-col gap-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              containerClassName="sm:col-span-2"
              label={t('product_title_req')}
              labelAside={
                <span
                  aria-live="polite"
                  className={`text-[11px] font-semibold tabular-nums ${values.title.length > TITLE_CHAR_LIMIT
                    ? 'text-[#ba1a1a] dark:text-red-400'
                    : 'text-[#737686] dark:text-slate-400'
                    }`}
                >
                  {values.title.length} / {TITLE_CHAR_LIMIT}
                </span>
              }
              type="text"
              required
              value={values.title}
              onChange={(e) => setField('title', e.target.value)}
              placeholder={t('product_title_placeholder')}
            />
            <Input
              label={t('brand')}
              type="text"
              value={values.brand}
              onChange={(e) => setField('brand', e.target.value)}
              placeholder={t('brand_placeholder')}
            />
          </div>

          <SelectInput
            label={t('condition')}
            value={values.productCondition}
            onChange={(e) => {
              const condition = e.target.value as ProductCondition;
              setField('productCondition', condition);
              // Used products cannot have the extended warranty (Flot Care policy).
              if (condition === 'used') setField('extendedWarranty', false);
            }}
            options={[
              { value: 'new', label: t('condition_new') },
              { value: 'used', label: t('condition_used') },
              { value: 'refurbished', label: t('condition_reconditioned') },
            ]}
          />

          <Input
            isTextArea
            rows={3}
            label={t('description')}
            value={values.description}
            onChange={(e) => setField('description', e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SelectInput
              label={t('category')}
              value={values.category}
              onChange={(e) => setField('category', Number(e.target.value))}
              options={[
                { value: '0', label: t('select_category') },
                ...(categories?.map((c) => ({ value: String(c.id), label: c.title })) || []),
              ]}
            />
            <SelectInput
              label={t('subcategory')}
              value={values.subCategory}
              defaultValue="0"
              onChange={(e) => changeSubcategory(Number(e.target.value))}
              options={[
                { value: '0', label: t('select_subcategory') },
                ...subcategories
              ]}
            />
            <SelectInput
              label={t('source_channel')}
              value={values.seller}
              onChange={(e) => setField('seller', e.target.value as Marketplace)}
              options={[
                { value: 'other', label: t('direct_atelier_wholesale') },
                { value: 'amazon', label: t('amazon_us_prime_slash') },
                { value: 'bestbuy', label: t('bestbuy_us_prime_slash') },
                { value: 'ebay', label: t('ebay_luxury') },
                { value: 'walmart', label: 'Walmart US' },
              ]}
            />
          </div>

          <KeywordsInput
            label={t('keywords')}
            keywords={values.keywords}
            onChange={(keywords) => setField('keywords', keywords)}
            helperText={t('keywords_product_hint')}
          />

          <Input
            label={t('supplier_seller_credentials')}
            type="text"
            value={values.supplierInfo}
            onChange={(e) => setField('supplierInfo', e.target.value)}
            placeholder={t('supplier_placeholder')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              containerClassName="sm:col-span-2"
              id="current-supplier-link"
              label={t('current_supplier_link_req')}
              type="text"
              inputMode="url"
              aria-required
              value={values.currentSupplierLink}
              onChange={(e) => setField('currentSupplierLink', e.target.value)}
              onBlur={() => setSupplierLinkTouched(true)}
              placeholder="https://"
              error={supplierLinkTouched ? supplierLinkError : undefined}
              helperText={t('current_supplier_link_hint')}
            />
            <Input
              id="seller-asin"
              label={t('seller_asin')}
              labelAside={
                <span className="flex items-center gap-2">
                  {linkAsin && linkAsin !== values.sellerAsin.trim().toUpperCase() && (
                    <button
                      type="button"
                      onClick={() => setField('sellerAsin', linkAsin)}
                      title={t('seller_asin_from_link_hint', { asin: linkAsin })}
                      className="text-[11px] font-bold text-[#004ac6] dark:text-blue-300 hover:underline cursor-pointer"
                    >
                      {t('seller_asin_from_link')}
                    </button>
                  )}
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                    {t('recommended')}
                  </span>
                </span>
              }
              type="text"
              maxLength={64}
              value={values.sellerAsin}
              onChange={(e) => setField('sellerAsin', e.target.value)}
              placeholder="B0XXXXXXXX"
              helperText={t('seller_asin_hint')}
            />
          </div>

          <PricingCalculator
            cost={values.usdPrice}
            retailPrice={values.retailPrice}
            onCostChange={updateCost}
            onRetailPriceChange={applyRetail}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Return policy"
              type="text"
              value={values.returnPolicy}
              onChange={(e) => setField('returnPolicy', e.target.value)}
            />
            <SelectInput
              label="Accepts returns"
              value={values.acceptReturn ? 'yes' : 'no'}
              onChange={(e) => setField('acceptReturn', e.target.value === 'yes')}
              options={[
                { value: 'yes', label: 'Yes' },
                { value: 'no', label: 'No' },
              ]}
            />
          </div>

          <StockToggle inStock={values.available} onChange={(v) => setField('available', v)} />
        </div>

        {/* Right Column: Photography */}
        <div className="lg:col-span-5 flex flex-col gap-3.5">
          <ImagePicker
            images={values.images}
            altPrefix={values.title}
            onChange={(v) => setField('images', v)}
            polishingUrls={imagePolish?.polishingImageUrls}
            failedUrls={imagePolish?.failedImageUrls}
            polishedUrls={imagePolish?.polishedUrls}
            onPolish={imagePolish && ((image) => imagePolish.polishImages([image], values.title))}
            onPolishAll={imagePolish && ((images) => imagePolish.polishImages(images, values.title))}
            quickPolish={imagePolish?.quick}
            onQuickPolishChange={imagePolish?.setQuick}
          />
          <StockToggle
            title={t('seller_choice')}
            description={t('seller_choice_desc')}
            inStock={values.sellerChoice}
            onChange={(v) => setField('sellerChoice', v)}
          />
          <StockToggle
            title={t('prime_delivery')}
            description={t('prime_delivery_desc')}
            inStock={values.primeDelivery}
            onChange={(v) => setField('primeDelivery', v)}
          />
          <StockToggle
            title={t('show_condition_chart')}
            description={t('show_condition_chart_desc')}
            inStock={values.showConditionChart}
            onChange={(v) => setField('showConditionChart', v)}
          />
          <StockToggle
            title={t('extended_warranty')}
            description={t(values.productCondition === 'used' ? 'extended_warranty_used_desc' : 'extended_warranty_desc')}
            inStock={values.productCondition !== 'used' && values.extendedWarranty}
            disabled={values.productCondition === 'used'}
            onChange={(v) => setField('extendedWarranty', v)}
          />
          <StockToggle
            title={t('size_support')}
            description={t('size_support_desc')}
            inStock={values.sizeSupport}
            onChange={(v) => setField('sizeSupport', v)}
          />
          {values.sizeSupport && (
            <SelectInput
              label={t('size_type')}
              value={values.sizeType}
              required
              onChange={(e) => setField('sizeType', e.target.value as SizeType | '')}
              options={[
                { value: '', label: t('select_size_type') },
                ...SIZE_TYPES.map((type) => ({ value: type, label: t(`size_type_${type}`) })),
              ]}
            />
          )}
          {onGenerateWithAi && (
            <button
              type="button"
              onClick={onGenerateWithAi}
              disabled={aiLoading}
              aria-busy={aiLoading}
              className={`${SECONDARY_BTN_CLASS} inline-flex items-center justify-center gap-1.5 w-full disabled:cursor-not-allowed disabled:opacity-80 ${aiLoading ? 'animate-pulse' : ''}`}
            >
              <Icon name="auto_awesome" className={`text-[16px] ${aiLoading ? 'animate-pulse' : ''}`} />
              {aiLoading ? t('ai_generating') : t('generate_and_translate_with_ai')}
            </button>
          )}
        </div>
      </div>

      <StepFooter
        onBack={onBack}
        onCancel={onCancel}
        submitLabel={submitLabel ?? t('next')}
        submitDisabled={!values.title.trim()}
      />
    </form>
  );
};
