import React, { useEffect, useRef, useState } from 'react';
import { Car, ImagePlus, Loader2, Pencil, X } from 'lucide-react';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import {
  AUTOMOBILE_TYPES,
  type Automobile,
  type AutomobilePayload,
  type AutomobileType,
  uploadAutomobileImage,
} from '@/api/automobile/automobiles';

export const MIN_YEAR = 1900;
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif';
export const maxYear = (): number => new Date().getFullYear() + 2;

interface AutomobileFormModalProps {
  /** The vehicle being edited; null to add one. */
  initialData: Automobile | null;
  isSaving?: boolean;
  onClose: () => void;
  onSave: (data: AutomobilePayload) => void;
}

const inputClass =
  'w-full h-10 px-3.5 text-sm text-[#0b1c30] dark:text-white bg-[#eff4ff] dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#004ac6] disabled:opacity-60';
const labelClass = 'text-xs font-semibold text-[#0b1c30] dark:text-gray-200';

// Optional text fields, in form order, with their translation keys.
const OPTIONAL_FIELDS = [
  { key: 'trim', labelKey: 'automobile_field_trim', placeholderKey: 'automobile_field_trim_placeholder' },
  { key: 'engineType', labelKey: 'automobile_field_engine', placeholderKey: 'automobile_field_engine_placeholder' },
  { key: 'transmissionType', labelKey: 'automobile_field_transmission', placeholderKey: 'automobile_field_transmission_placeholder' },
  { key: 'bodyStyle', labelKey: 'automobile_field_body_style', placeholderKey: 'automobile_field_body_style_placeholder' },
] as const;

type OptionalField = (typeof OPTIONAL_FIELDS)[number]['key'];

/**
 * Add or edit a vehicle: type, brand, model and year, plus optional trim, engine, transmission, body style and
 * picture. A newly picked picture is uploaded when the form is saved.
 */
export const AutomobileFormModal: React.FC<AutomobileFormModalProps> = ({ initialData, isSaving = false, onClose, onSave }) => {
  const { t } = useLocales();
  const [automobileType, setAutomobileType] = useState<AutomobileType>(initialData?.automobileType ?? 'car');
  const [brand, setBrand] = useState(initialData?.brand ?? '');
  const [model, setModel] = useState(initialData?.model ?? '');
  const [year, setYear] = useState(initialData?.year ? String(initialData.year) : '');
  const [optional, setOptional] = useState<Record<OptionalField, string>>({
    trim: initialData?.trim ?? '',
    engineType: initialData?.engineType ?? '',
    transmissionType: initialData?.transmissionType ?? '',
    bodyStyle: initialData?.bodyStyle ?? '',
  });

  // The saved picture ('' once removed); a newly picked file replaces it and is uploaded on save.
  const [imageUrl, setImageUrl] = useState(initialData?.imageUrl ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState(initialData?.imageUrl ?? '');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Show a picked file, and release its temporary URL when it is replaced or the modal closes.
  useEffect(() => {
    if (!imageFile) return undefined;
    const objectUrl = URL.createObjectURL(imageFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(t('automobile_image_invalid_type'));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error(t('automobile_image_too_large'));
      return;
    }
    setImageFile(file);
  };

  const removeImage = (): void => {
    setImageFile(null);
    setImageUrl('');
    setPreviewUrl('');
  };

  const isBusy = isSaving || isUploading;
  const yearNumber = year.trim() === '' ? null : Number(year);
  const isYearValid = yearNumber === null || (Number.isInteger(yearNumber) && yearNumber >= MIN_YEAR && yearNumber <= maxYear());
  const canSave = brand.trim() !== '' && model.trim() !== '' && isYearValid && !isBusy;

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!canSave) return;
    let savedImageUrl: string | null = imageUrl || null;
    if (imageFile) {
      setIsUploading(true);
      try {
        savedImageUrl = await uploadAutomobileImage(imageFile);
      } catch {
        toast.error(t('automobile_image_upload_failed'));
        return;
      } finally {
        setIsUploading(false);
      }
    }
    const text = (value: string): string | null => value.trim() || null;
    onSave({
      automobileType,
      brand: brand.trim(),
      model: model.trim(),
      year: yearNumber,
      trim: text(optional.trim),
      engineType: text(optional.engineType),
      transmissionType: text(optional.transmissionType),
      bodyStyle: text(optional.bodyStyle),
      imageUrl: savedImageUrl,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="automobile-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-150"
    >
      <div className="bg-white dark:bg-[#131b2e] rounded-xl shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto border border-[#e5eeff] dark:border-gray-700 animate-in zoom-in-95 duration-150">
        <div className="p-6 bg-[#eff4ff] dark:bg-gray-800/80 flex items-center justify-between border-b border-[#e5eeff] dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white bg-[#004ac6] shadow-xs">
              {initialData ? <Pencil size={16} /> : <Car size={18} />}
            </div>
            <div>
              <h3 id="automobile-form-title" className="font-semibold text-lg text-[#0b1c30] dark:text-white leading-tight">
                {t(initialData ? 'automobile_edit_title' : 'automobile_add_title')}
              </h3>
              <span className="text-xs text-[#565e74] dark:text-gray-400">{t('automobile_modal_subtitle')}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label={t('cancel')}
            className="p-1 text-[#565e74] hover:text-[#0b1c30] dark:hover:text-white rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>{t('automobile_field_type')}</span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('automobile_field_type')}>
              {AUTOMOBILE_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={automobileType === type}
                  onClick={() => setAutomobileType(type)}
                  disabled={isBusy}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    automobileType === type
                      ? 'bg-[#004ac6] text-white shadow-xs'
                      : 'bg-[#eff4ff] dark:bg-gray-800 text-[#0b1c30] dark:text-white hover:bg-[#dae2fd] dark:hover:bg-gray-700'
                  }`}
                >
                  {t(`automobile_type_${type}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="automobile-brand" className={labelClass}>{t('automobile_field_brand')}</label>
              <input
                id="automobile-brand"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className={inputClass}
                placeholder={t('automobile_field_brand_placeholder')}
                maxLength={255}
                required
                disabled={isBusy}
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="automobile-model" className={labelClass}>{t('automobile_field_model')}</label>
              <input
                id="automobile-model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className={inputClass}
                placeholder={t('automobile_field_model_placeholder')}
                maxLength={255}
                required
                disabled={isBusy}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="automobile-year" className={labelClass}>{t('automobile_field_year')}</label>
            <input
              id="automobile-year"
              type="number"
              inputMode="numeric"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              min={MIN_YEAR}
              max={maxYear()}
              step={1}
              aria-invalid={!isYearValid}
              className={`${inputClass} max-w-[160px] ${isYearValid ? '' : 'ring-1 ring-red-500'}`}
              placeholder={String(new Date().getFullYear())}
              disabled={isBusy}
            />
            {!isYearValid && (
              <span className="text-[11px] text-red-600 dark:text-red-400">
                {t('automobile_year_invalid', { min: MIN_YEAR, max: maxYear() })}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {OPTIONAL_FIELDS.map(({ key, labelKey, placeholderKey }) => (
              <div key={key} className="flex flex-col gap-1.5">
                <label htmlFor={`automobile-${key}`} className={labelClass}>
                  {t(labelKey)} <span className="font-normal text-[#565e74] dark:text-gray-400">{t('automobile_optional')}</span>
                </label>
                <input
                  id={`automobile-${key}`}
                  value={optional[key]}
                  onChange={(e) => setOptional((prev) => ({ ...prev, [key]: e.target.value }))}
                  className={inputClass}
                  placeholder={t(placeholderKey)}
                  maxLength={255}
                  disabled={isBusy}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>
              {t('automobile_field_image')} <span className="font-normal text-[#565e74] dark:text-gray-400">{t('automobile_optional')}</span>
            </span>
            <input
              ref={fileInputRef}
              onChange={handleFileChange}
              accept={IMAGE_TYPES}
              className="hidden"
              type="file"
              aria-label={t('automobile_image_choose')}
              data-testid="automobile-image-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isBusy}
              className="relative w-full h-36 rounded-lg overflow-hidden bg-[#eff4ff] dark:bg-gray-800 border border-dashed border-gray-300 dark:border-gray-600 hover:border-[#004ac6] transition-colors flex items-center justify-center group disabled:opacity-60"
            >
              {previewUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt={t('automobile_image_preview')} className="w-full h-full object-contain" />
                  <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-semibold">
                    <ImagePlus size={18} />
                    {t('automobile_image_replace')}
                  </span>
                </>
              ) : (
                <span className="flex flex-col items-center gap-1 text-xs font-semibold text-[#565e74] dark:text-gray-400">
                  <ImagePlus size={24} />
                  {t('automobile_image_choose')}
                  <span className="text-[11px] font-normal">{t('automobile_image_hint')}</span>
                </span>
              )}
            </button>
            {previewUrl && (
              <button
                type="button"
                onClick={removeImage}
                disabled={isBusy}
                className="self-start text-[11px] font-semibold text-red-600 hover:underline disabled:opacity-60"
              >
                {t('automobile_image_remove')}
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={onClose}
              disabled={isBusy}
              className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-800 dark:hover:text-white transition-colors"
              type="button"
            >
              {t('cancel')}
            </button>
            <button
              disabled={!canSave}
              className="px-5 py-2.5 bg-[#004ac6] text-white text-xs font-semibold rounded-lg shadow-sm hover:bg-[#2563eb] transition-colors disabled:opacity-60 flex items-center gap-1.5"
              type="submit"
            >
              {isBusy && <Loader2 size={14} className="animate-spin" />}
              {t(initialData ? 'automobile_save' : 'automobile_add')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
