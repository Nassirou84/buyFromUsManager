import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  IMAGE_ASPECT_RATIOS,
  useGenerateImage,
  type GeneratedImage,
  type ImageAspectRatio,
} from '@/api/product/generate-image';
import type { ProductImage } from './use-product-form';

export const MAX_REFERENCE_IMAGES = 4;
const MAX_PROMPT_LENGTH = 2000;

const EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

const toDataUri = ({ mimeType, data }: GeneratedImage): string => `data:${mimeType};base64,${data}`;

export const generatedImageToFile = ({ mimeType, data }: GeneratedImage, name: string): File => {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], `${name}.${EXTENSIONS[mimeType] ?? 'png'}`, { type: mimeType });
};

interface ImageGenerationModalProps {
  open: boolean;
  onClose: () => void;
  /** The product's current images, offered as references. */
  productImages: ProductImage[];
  productTitle: string;
  /** Adds the chosen images to the product; omitted while there is no product form to add them to. */
  onAddImages?: (images: ProductImage[]) => void;
}

const SECTION_LABEL_CLASS = 'text-[12px] font-semibold text-[#0b1c30] dark:text-white';

// AI image generation (Gemini) for the add-product page: a prompt, optional reference photos of the
// product and an aspect ratio. Results pile up so several attempts can be compared, then the chosen ones
// are added to the product's images or downloaded.
export const ImageGenerationModal: React.FC<ImageGenerationModalProps> = ({
  open,
  onClose,
  productImages,
  productTitle,
  onAddImages,
}) => {
  const { t } = useLocales();
  const { mutate, isPending } = useGenerateImage();

  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('1:1');
  const [referenceUrls, setReferenceUrls] = useState<string[]>([]);
  const [results, setResults] = useState<GeneratedImage[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [modelMessage, setModelMessage] = useState<string | null>(null);

  // A fresh session each time it opens; references default to the cover photo.
  useEffect(() => {
    if (!open) return;
    setPrompt('');
    setResults([]);
    setSelected([]);
    setModelMessage(null);
    setReferenceUrls(productImages.length > 0 ? [productImages[0].url] : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggleReference = (url: string): void => {
    setReferenceUrls((prev) => {
      if (prev.includes(url)) return prev.filter((u) => u !== url);
      if (prev.length >= MAX_REFERENCE_IMAGES) {
        toast.error(t('image_gen_max_references', { count: MAX_REFERENCE_IMAGES }));
        return prev;
      }
      return [...prev, url];
    });
  };

  const toggleResult = (index: number): void =>
    setSelected((prev) => (prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]));

  const handleGenerate = (): void => {
    const text = prompt.trim();
    if (!text || isPending) return;

    // Uploaded photos go up as files; scraped ones as URLs the backend downloads.
    const references = productImages.filter((img) => referenceUrls.includes(img.url));
    const files = references.flatMap((img) => (img.file ? [img.file] : []));
    const urls = references.flatMap((img) => (img.file ? [] : [img.url]));

    setModelMessage(null);
    mutate(
      { prompt: text, aspectRatio, files, urls },
      {
        onSuccess: (data) => {
          // New results start selected. Only one generation runs at a time, so `results` is current.
          setSelected((sel) => [...sel, ...data.images.map((_, i) => results.length + i)]);
          setResults((prev) => [...prev, ...data.images]);
        },
        onError: (error) => {
          if (error?.message) setModelMessage(error.message);
          toast.error(t('image_gen_error'));
        },
      },
    );
  };

  const handleAdd = (): void => {
    if (!onAddImages || selected.length === 0) return;
    const stamp = Date.now();
    const images = [...selected]
      .sort((a, b) => a - b)
      .map((index, i) => {
        const file = generatedImageToFile(results[index], `ai-image-${stamp}-${i + 1}`);
        return { url: URL.createObjectURL(file), file };
      });
    onAddImages(images);
    toast.success(t('image_gen_added', { count: images.length }));
    onClose();
  };

  const download = (image: GeneratedImage, index: number): void => {
    const link = document.createElement('a');
    link.href = toDataUri(image);
    link.download = `ai-image-${index + 1}.${EXTENSIONS[image.mimeType] ?? 'png'}`;
    link.click();
  };

  const pillClass = (active: boolean): string =>
    `px-2.5 py-1 rounded-md text-[12px] font-semibold border transition-colors cursor-pointer ${
      active
        ? 'bg-[#004ac6] border-[#004ac6] text-white dark:bg-blue-600 dark:border-blue-600'
        : 'bg-white dark:bg-slate-900 border-[#dce9ff] dark:border-slate-700 text-[#565e74] dark:text-slate-300 hover:border-[#004ac6]'
    }`;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isPending && onClose()}>
      <DialogContent className="max-w-3xl w-[calc(100vw-24px)] max-h-[90vh] flex flex-col gap-4 bg-white dark:bg-[#131b2e] border-[#dce9ff] dark:border-slate-800 p-5 sm:p-6">
        <DialogHeader className="text-left">
          <div className="flex items-center gap-3 pr-6">
            <span className="flex items-center justify-center w-10 h-10 rounded-full bg-[#eff4ff] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300 shrink-0">
              <Icon name="auto_awesome" className="text-[22px]" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white">
                {t('image_gen_title')}
              </DialogTitle>
              <DialogDescription className="text-[12.5px] text-[#565e74] dark:text-slate-400 truncate">
                {productTitle || t('image_gen_subtitle')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4 -mx-1 px-1">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="image-gen-prompt" className={SECTION_LABEL_CLASS}>
                {t('image_gen_prompt_label')}
              </label>
              <span className="text-[11px] text-[#565e74] dark:text-slate-400">
                {prompt.length} / {MAX_PROMPT_LENGTH}
              </span>
            </div>
            <textarea
              id="image-gen-prompt"
              value={prompt}
              maxLength={MAX_PROMPT_LENGTH}
              rows={3}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleGenerate();
              }}
              placeholder={t('image_gen_prompt_placeholder')}
              className="w-full px-3 py-2 rounded-lg border border-[#dce9ff] dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-[#0b1c30] dark:text-white placeholder:text-[#737686] focus:outline-none focus:ring-2 focus:ring-[#004ac6]/30 resize-y"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={SECTION_LABEL_CLASS}>
              {t('image_gen_references', { count: referenceUrls.length, max: MAX_REFERENCE_IMAGES })}
            </span>
            {productImages.length === 0 ? (
              <p className="text-[11.5px] text-[#565e74] dark:text-slate-400">{t('image_gen_no_references')}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {productImages.map(({ url }, idx) => {
                  const active = referenceUrls.includes(url);
                  return (
                    <button
                      key={`${idx}-${url.slice(-24)}`}
                      type="button"
                      role="checkbox"
                      aria-checked={active}
                      aria-label={t('image_gen_reference_n', { n: idx + 1 })}
                      onClick={() => toggleReference(url)}
                      className={`relative w-16 h-16 rounded-lg overflow-hidden border-2 cursor-pointer transition-colors ${
                        active ? 'border-[#004ac6] ring-2 ring-[#004ac6]/30' : 'border-slate-200 dark:border-slate-700 opacity-60 hover:opacity-100'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="w-full h-full object-cover bg-white" />
                      {active && (
                        <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#004ac6] text-white flex items-center justify-center">
                          <Icon name="check" className="text-[11px]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={SECTION_LABEL_CLASS}>{t('image_gen_aspect_ratio')}</span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('image_gen_aspect_ratio')}>
              {IMAGE_ASPECT_RATIOS.map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  role="radio"
                  aria-checked={aspectRatio === ratio}
                  onClick={() => setAspectRatio(ratio)}
                  className={pillClass(aspectRatio === ratio)}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={!prompt.trim() || isPending}
            className="self-start px-4 py-2 bg-[#004ac6] hover:bg-[#003ea8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-[13px] font-semibold rounded-lg shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon name={isPending ? 'progress_activity' : 'auto_awesome'} className={`text-[17px] ${isPending ? 'animate-spin' : ''}`} />
            <span>{isPending ? t('image_gen_generating') : results.length > 0 ? t('image_gen_generate_another') : t('image_gen_generate')}</span>
          </button>

          {modelMessage && (
            <p className="text-[12px] text-[#ba1a1a] dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-lg px-3 py-2">
              {modelMessage}
            </p>
          )}

          {results.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className={SECTION_LABEL_CLASS}>{t('image_gen_results', { count: results.length })}</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {results.map((image, index) => {
                  const active = selected.includes(index);
                  return (
                    <div
                      key={index}
                      className={`relative rounded-xl overflow-hidden border-2 ${
                        active ? 'border-[#004ac6] ring-2 ring-[#004ac6]/30' : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={active}
                        aria-label={t('image_gen_result_n', { n: index + 1 })}
                        onClick={() => toggleResult(index)}
                        className="block w-full cursor-pointer"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={toDataUri(image)} alt="" className="w-full aspect-square object-contain bg-[#f8f9ff] dark:bg-slate-900" />
                      </button>
                      {active && (
                        <span className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-[#004ac6] text-white flex items-center justify-center pointer-events-none">
                          <Icon name="check" className="text-[13px]" />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => download(image, index)}
                        aria-label={t('image_gen_download')}
                        title={t('image_gen_download')}
                        className="absolute top-1.5 right-1.5 p-1 rounded-md bg-white/90 dark:bg-slate-800/90 text-[#004ac6] dark:text-blue-300 cursor-pointer"
                      >
                        <Icon name="download" className="text-[15px]" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-1 border-t border-[#e5eeff] dark:border-slate-800">
          {!onAddImages && results.length > 0 && (
            <span className="text-[11.5px] text-[#565e74] dark:text-slate-400 sm:mr-auto">{t('image_gen_add_later')}</span>
          )}
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="px-4 py-2 text-[13px] font-semibold rounded-lg border border-[#dce9ff] dark:border-slate-700 text-[#0b1c30] dark:text-white hover:bg-[#eff4ff] dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            {t('close')}
          </button>
          {onAddImages && (
            <button
              type="button"
              onClick={handleAdd}
              disabled={selected.length === 0 || isPending}
              className="px-4 py-2 bg-[#004ac6] hover:bg-[#003ea8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-[13px] font-semibold rounded-lg shadow-2xs flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Icon name="add" className="text-[17px]" />
              <span>{t('image_gen_add_selected', { count: selected.length })}</span>
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
