import React from 'react';
import useLocales from '@/locales/use-locales';
import { DetailsSection } from './DetailsSection';
import { FeaturesSection } from './FeaturesSection';
import { StepFooter } from './StepFooter';
import { VariantsSection } from './VariantsSection';
import { ProductFormValues, SetField } from './use-product-form';
import type { ImagePolish } from './use-image-polish';

interface ExtrasStepProps {
  values: ProductFormValues;
  setField: SetField;
  onBack: () => void;
  onSave: () => void;
  onCancel: () => void;
  submitLabel?: string;
  isSaving?: boolean;
  /** AI polishing of the variant images (per image and "Polish all"); no polish buttons without it. */
  imagePolish?: ImagePolish;
}

export const ExtrasStep: React.FC<ExtrasStepProps> = ({
  values,
  setField,
  onBack,
  onSave,
  onCancel,
  submitLabel,
  isSaving,
  imagePolish,
}) => {
  const { t } = useLocales();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      className="flex flex-col gap-5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: product details & features */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <DetailsSection details={values.details} onChange={(v) => setField('details', v)} />
          <FeaturesSection features={values.features} onChange={(v) => setField('features', v)} />
        </div>

        {/* Right: variants manager */}
        <VariantsSection
          className="lg:col-span-6"
          variants={values.variants}
          defaultPrice={values.retailPrice}
          sourceCost={values.usdPrice}
          onChange={(v) => setField('variants', v)}
          polishingIds={imagePolish?.polishingVariantIds}
          failedIds={imagePolish?.failedVariantIds}
          polishedUrls={imagePolish?.polishedUrls}
          onPolishImage={imagePolish && ((variant) => imagePolish.polishVariants([variant], values.title))}
          onPolishAll={imagePolish && ((variants) => imagePolish.polishVariants(variants, values.title))}
          quickPolish={imagePolish?.quick}
          onQuickPolishChange={imagePolish?.setQuick}
        />
      </div>

      <StepFooter
        onBack={onBack}
        onCancel={onCancel}
        submitLabel={submitLabel ?? t('save_publish_to_catalog')}
        submitDisabled={!values.title.trim()}
        submitLoading={isSaving}
      />
    </form>
  );
};
