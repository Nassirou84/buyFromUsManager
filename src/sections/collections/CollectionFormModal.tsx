import useLocales from '@/locales/use-locales';
import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Icon } from '@/components/lucide-icon';
import { COLLECTION_TYPES, type CollectionType, type ProductCollection, type ProductCollectionPayload } from '@/types/collection';
import { uploadCollectionImage } from '@/api/collection/upload-collection-image';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const DEFAULT_COLOR = '#004AC6';
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

interface CollectionFormModalProps {
  onClose: () => void;
  onSave: (data: ProductCollectionPayload) => void;
  /** The collection being edited; null to create one. */
  initialData: ProductCollection | null;
  isSaving?: boolean;
}

const inputClass =
  'w-full h-10 px-3.5 text-sm text-[#0b1c30] dark:text-white bg-[#eff4ff] dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#004ac6]';
const labelClass = 'text-xs font-semibold text-[#0b1c30] dark:text-gray-200';

const TYPE_ICONS: Record<CollectionType, string> = { standard: 'style', gift: 'card_giftcard' };

/** Create / edit a collection: type, title, description, image, colour, whether it is active and on the homepage. */
export const CollectionFormModal: React.FC<CollectionFormModalProps> = ({ onClose, onSave, initialData, isSaving = false }) => {
  const { t } = useLocales();
  const [type, setType] = useState<CollectionType>(initialData?.type ?? 'standard');
  const [title, setTitle] = useState(initialData?.title ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [color, setColor] = useState(initialData?.color ?? DEFAULT_COLOR);
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);
  const [displayOnHomePage, setDisplayOnHomePage] = useState(initialData?.displayOnHomePage ?? false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState(initialData?.imageUrl ?? '');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Release the temporary object URL of a picked file when it is replaced or the modal closes.
  useEffect(() => {
    if (!imageFile) return;
    const objectUrl = URL.createObjectURL(imageFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(t('collection_image_invalid_type'));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error(t('collection_image_too_large'));
      return;
    }
    setImageFile(file);
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error(t('collection_title_required'));
      return;
    }
    if (!HEX_COLOR.test(color)) {
      toast.error(t('collection_color_invalid'));
      return;
    }

    // The current image, none once removed; a newly picked file is uploaded first and its URL saved instead.
    let imageUrl: string | null = previewUrl && !imageFile ? previewUrl : null;
    if (imageFile) {
      setIsUploading(true);
      try {
        imageUrl = await uploadCollectionImage(imageFile);
      } catch {
        toast.error(t('collection_image_upload_failed'));
        return;
      } finally {
        setIsUploading(false);
      }
    }

    onSave({ type, title: title.trim(), description: description.trim() || null, imageUrl, color: color.toUpperCase(), isActive, displayOnHomePage });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#131b2e] rounded-xl shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto border border-[#e5eeff] dark:border-gray-700 animate-in zoom-in-95 duration-150">
        <div className="p-6 bg-[#eff4ff] dark:bg-gray-800/80 flex items-center justify-between border-b border-[#e5eeff] dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-xs" style={{ backgroundColor: HEX_COLOR.test(color) ? color : DEFAULT_COLOR }}>
              <Icon name={initialData ? 'edit' : 'add'} className="text-[18px]" />
            </div>
            <div>
              <h3 className="font-semibold text-lg text-[#0b1c30] dark:text-white leading-tight">
                {t(initialData ? 'collection_edit_title' : 'collection_create')}
              </h3>
              <span className="text-xs text-[#565e74] dark:text-gray-400">{t('collection_modal_subtitle')}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('cancel')}
            className="p-1 text-[#565e74] hover:text-[#0b1c30] dark:hover:text-white rounded-lg transition-colors"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span id="collection-type-label" className={labelClass}>{t('collection_field_type')}</span>
            <div role="radiogroup" aria-labelledby="collection-type-label" className="grid grid-cols-2 gap-2">
              {COLLECTION_TYPES.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={type === value}
                  aria-label={t(`collection_type_${value}`)}
                  aria-describedby={`collection-type-${value}-hint`}
                  onClick={() => setType(value)}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-colors ${
                    type === value
                      ? 'border-[#004ac6] bg-[#eff4ff] dark:bg-gray-800 ring-1 ring-[#004ac6]'
                      : 'border-[#e5eeff] dark:border-gray-700 hover:border-[#004ac6]/50'
                  }`}
                >
                  <Icon name={TYPE_ICONS[value]} className={`text-[18px] mt-0.5 ${type === value ? 'text-[#004ac6] dark:text-blue-400' : 'text-[#737686]'}`} />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-xs font-semibold text-[#0b1c30] dark:text-white">{t(`collection_type_${value}`)}</span>
                    <span id={`collection-type-${value}-hint`} className="text-[11px] text-gray-500 dark:text-gray-400">{t(`collection_type_${value}_hint`)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="collection-title" className={labelClass}>{t('collection_field_title')}</label>
            <input
              id="collection-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
              placeholder={t('collection_field_title_placeholder')}
              maxLength={255}
              required
              type="text"
            />
            {initialData?.slug && (
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                {t('collection_slug')} <span className="font-mono text-[#0b1c30] dark:text-gray-200">{initialData.slug}</span> · {t('collection_slug_hint')}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="collection-description" className={labelClass}>{t('collection_field_description')}</label>
            <textarea
              id="collection-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-h-20 px-3.5 py-2.5 text-sm text-[#0b1c30] dark:text-white bg-[#eff4ff] dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#004ac6]"
              placeholder={t('collection_field_description_placeholder')}
              maxLength={5000}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>{t('collection_field_image')}</span>
            <input
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              type="file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="relative w-full h-36 rounded-lg overflow-hidden bg-[#eff4ff] dark:bg-gray-800 border border-dashed border-gray-300 dark:border-gray-600 hover:border-[#004ac6] transition-colors flex items-center justify-center group"
            >
              {previewUrl ? (
                <>
                  <span className="w-20 h-20 rounded-2xl overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previewUrl} alt={t('collection_image_preview')} className="w-full h-full object-contain" />
                  </span>
                  <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-semibold">
                    <Icon name="cloud_upload" className="text-[18px]" />
                    {t('collection_image_replace')}
                  </span>
                </>
              ) : (
                <span className="flex flex-col items-center gap-1 text-xs font-semibold text-[#565e74] dark:text-gray-400">
                  <Icon name="cloud_upload" className="text-[24px]" />
                  {t('collection_image_choose')}
                  <span className="text-[11px] font-normal">{t('collection_image_hint')}</span>
                </span>
              )}
            </button>
            {previewUrl && (
              <button
                type="button"
                onClick={() => {
                  setImageFile(null);
                  setPreviewUrl('');
                }}
                className="self-start text-[11px] font-semibold text-red-600 hover:underline"
              >
                {t('collection_image_remove')}
              </button>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="collection-color" className={labelClass}>{t('collection_field_color')}</label>
            <div className="flex items-center gap-3">
              <input
                id="collection-color"
                type="color"
                value={HEX_COLOR.test(color) ? color : DEFAULT_COLOR}
                onChange={(e) => setColor(e.target.value.toUpperCase())}
                className="h-10 w-14 p-1 rounded-lg bg-[#eff4ff] dark:bg-gray-800 cursor-pointer"
              />
              <input
                value={color}
                onChange={(e) => setColor(e.target.value.trim())}
                aria-label={t('collection_field_color_hex')}
                className={`${inputClass} font-mono uppercase max-w-[140px] ${HEX_COLOR.test(color) ? '' : 'ring-1 ring-red-500'}`}
                maxLength={7}
                placeholder={DEFAULT_COLOR}
                type="text"
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3.5 bg-[#eff4ff] dark:bg-gray-800/60 rounded-lg">
            <div>
              <span className="text-xs font-semibold text-[#0b1c30] dark:text-white">{t('collection_active')}</span>
              <p className="text-[11px] text-gray-500">{t('collection_active_hint')}</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="sr-only peer" type="checkbox" aria-label={t('collection_active')} />
              <div className="w-11 h-6 bg-gray-300 dark:bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#004ac6]"></div>
            </label>
          </div>

          <div className="flex items-center justify-between p-3.5 bg-[#eff4ff] dark:bg-gray-800/60 rounded-lg">
            <div>
              <span className="text-xs font-semibold text-[#0b1c30] dark:text-white">{t('collection_homepage')}</span>
              <p className="text-[11px] text-gray-500">{t('collection_homepage_hint')}</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input checked={displayOnHomePage} onChange={(e) => setDisplayOnHomePage(e.target.checked)} className="sr-only peer" type="checkbox" aria-label={t('collection_homepage')} />
              <div className="w-11 h-6 bg-gray-300 dark:bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#004ac6]"></div>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-800 dark:hover:text-white transition-colors" type="button">
              {t('cancel')}
            </button>
            <button
              disabled={isSaving || isUploading}
              className="px-5 py-2.5 bg-[#004ac6] text-white text-xs font-semibold rounded-lg shadow-sm hover:bg-[#2563eb] transition-colors disabled:opacity-60"
              type="submit"
            >
              {t(initialData ? 'collection_save' : 'collection_create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
