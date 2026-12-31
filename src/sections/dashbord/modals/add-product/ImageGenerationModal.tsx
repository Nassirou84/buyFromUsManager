import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useGetCategories } from '@/api/categories/get-all-categories';
import {
  IMAGE_ASPECT_RATIOS,
  IMAGE_STYLES,
  generateProductImage,
  type GenerateImageError,
  type GenerateProductImageVars,
  type GeneratedImage,
  type ImageAspectRatio,
  type ImageStyle,
} from '@/api/product/generate-image';
import type { ProductDetail } from '../../types';
import type { ProductImage } from './use-product-form';
import { isLaptopSubcategory } from './polish-context';
import { imagePromptFor, isClothingOrShoes, isFashion, FASHION_ANGLES } from './image-prompts';

export const MAX_SHOWCASE_IMAGES = 6;
const SHOWCASE_COUNTS = Array.from({ length: MAX_SHOWCASE_IMAGES }, (_, i) => i + 1);
const MAX_INSTRUCTIONS_LENGTH = 1000;
const MAX_SPECS = 12;
// Other product photos sent with each showcase shot (the api uses at most 3).
const MAX_REFERENCES = 3;
const MAX_FEATURES = 6;

const EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

export const STYLE_LABEL_KEYS: Record<ImageStyle, string> = {
  worn: 'image_gen_style_worn',
  specs: 'image_gen_style_specs',
  lifestyle: 'image_gen_style_lifestyle',
  studio: 'image_gen_style_studio',
  detail: 'image_gen_style_detail',
  back: 'image_gen_style_back',
  side: 'image_gen_style_side',
  ports: 'image_gen_style_ports',
};
const STYLE_ICONS: Record<ImageStyle, string> = {
  worn: 'person',
  specs: 'format_list_bulleted',
  lifestyle: 'home',
  studio: 'photo_camera',
  detail: 'search',
  back: 'autorenew',
  side: 'arrow_forward',
  ports: 'search',
};
// A particular view: the category's suggested instructions (full length, a room…) would contradict it.
const VIEW_STYLES: readonly ImageStyle[] = ['detail', 'back', 'side', 'ports'];

const toDataUri = ({ mimeType, data }: GeneratedImage): string => `data:${mimeType};base64,${data}`;

export const generatedImageToFile = ({ mimeType, data }: GeneratedImage, name: string): File => {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], `${name}.${EXTENSIONS[mimeType] ?? 'png'}`, { type: mimeType });
};

/** The n-th showcase shot cycles through the chosen styles. */
export const styleForShot = (styles: ImageStyle[], index: number): ImageStyle => styles[index % styles.length];

interface Slot {
  id: number;
  kind: 'main' | 'showcase';
  style?: ImageStyle;
  status: 'pending' | 'done' | 'error';
  image?: GeneratedImage;
  message?: string | null;
}

export interface GeneratedImagesResult {
  /** The polished photo, to become the cover. */
  main?: ProductImage;
  showcase: ProductImage[];
  /** The product photo the main image was made from; replaced by it. */
  replaceUrl?: string;
}

/** The product's images with the generated ones: the polished photo takes the place of its source, as the cover; showcase shots go after. */
export const withGeneratedImages = (images: ProductImage[], { main, showcase, replaceUrl }: GeneratedImagesResult): ProductImage[] => {
  const rest = images.filter((img) => img.url !== replaceUrl);
  return main ? [main, ...rest, ...showcase] : [...rest, ...showcase];
};

interface ImageGenerationModalProps {
  open: boolean;
  onClose: () => void;
  /** The product's current images; one of them (or an upload) is the source photo. */
  productImages: ProductImage[];
  productTitle: string;
  categoryId: number;
  subCategoryId: number;
  details: ProductDetail[];
  /** Optional product details already known, sent along so the AI generates the exact product. */
  productBrand?: string;
  description?: string;
  features?: string[];
  /** Adds the chosen images to the product; omitted while there is no product form to add them to. */
  onApply?: (result: GeneratedImagesResult) => void;
}

const SECTION_LABEL_CLASS = 'text-[12px] font-semibold text-[#0b1c30] dark:text-white';

// AI product photographer (Meta AI), in a panel sliding in from the right. From one source photo it makes a
// polished main image (higher resolution and softer shadows, otherwise unchanged) and a chosen number of showcase
// shots styled for the subcategory: worn, specs display, lifestyle, studio angles, close-ups. Each image shows up
// as soon as it is ready; the chosen ones replace the source photo (main) and join the product's images.
export const ImageGenerationModal: React.FC<ImageGenerationModalProps> = ({
  open,
  onClose,
  productImages,
  productTitle,
  categoryId,
  subCategoryId,
  details,
  productBrand = '',
  description = '',
  features = [],
  onApply,
}) => {
  const { t } = useLocales();
  const { data: categories } = useGetCategories();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [upload, setUpload] = useState<ProductImage | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  // Product photos taken out of the source choices here; they stay on the product.
  const [hiddenUrls, setHiddenUrls] = useState<string[]>([]);
  const [subcategory, setSubcategory] = useState<number>(subCategoryId);
  // What the admin picked; until then the styles follow the subcategory.
  const [pickedStyles, setStyles] = useState<ImageStyle[] | null>(null);
  const [count, setCount] = useState(2);
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('4:3');
  // What the admin typed; until then the field shows the category's suggested prompt.
  const [typedInstructions, setInstructions] = useState<string | null>(null);
  // Off until the admin confirms it: polishing replaces the source photo with an AI-made copy.
  const [polishMain, setPolishMain] = useState(false);
  // On top of polishing: a laptop gets a new screen wallpaper and only its chip stickers. What the admin picked;
  // until then it is on for a laptop subcategory and off otherwise.
  const [pickedEditWallpaper, setEditWallpaper] = useState<boolean | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  // Bumped by "start over" so late answers from an abandoned run are ignored.
  const runRef = useRef(0);

  const sources = useMemo(() => {
    const visible = productImages.filter((img) => !hiddenUrls.includes(img.url));
    return upload ? [...visible, upload] : visible;
  }, [productImages, upload, hiddenUrls]);
  const source = sources.find((s) => s.url === sourceUrl) ?? sources[0] ?? null;

  // Follow the product's subcategory until the admin picks another one here.
  useEffect(() => setSubcategory(subCategoryId), [subCategoryId]);

  const subcategoryOptions = useMemo(
    () =>
      (categories ?? []).map((c) => ({
        id: c.id,
        title: c.title,
        subcategories: c.subcategories.map((sc) => ({ id: sc.id, title: sc.title })),
      })),
    [categories],
  );
  const parentCategory =
    subcategoryOptions.find((c) => c.subcategories.some((sc) => sc.id === subcategory)) ??
    subcategoryOptions.find((c) => c.id === categoryId);
  const subcategoryTitle = parentCategory?.subcategories.find((sc) => sc.id === subcategory)?.title;

  const isApparel = isClothingOrShoes(parentCategory?.title, subcategoryTitle);
  // Fashion is shown, never annotated: no spec infographic, and worn unless it is underwear.
  const fashion = isFashion(parentCategory?.title, subcategoryTitle);
  // Ports only make sense on tech; fashion has no specs either.
  const tech = /^([ée]lectronique|ordinateur|jeux)/i.test(parentCategory?.title ?? '');
  const availableStyles: readonly ImageStyle[] = IMAGE_STYLES.filter(
    (s) => !(fashion && s === 'specs') && !(!tech && s === 'ports'),
  );
  const wornByDefault = isApparel || (fashion && !/lingerie|sous-v/i.test(subcategoryTitle ?? ''));
  const styles: ImageStyle[] = (pickedStyles ?? (wornByDefault ? ['worn'] : ['studio', 'lifestyle'])).filter((s) =>
    availableStyles.includes(s),
  );
  const editWallpaper = pickedEditWallpaper ?? isLaptopSubcategory(subcategoryTitle);
  const instructions = typedInstructions ?? imagePromptFor(parentCategory?.title, subcategoryTitle);

  const isGenerating = slots.some((s) => s.status === 'pending');
  const mainSlot = slots.find((s) => s.kind === 'main');

  const updateSlot = (run: number, id: number, patch: Partial<Slot>): void => {
    if (run !== runRef.current) return;
    setSlots((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    if (patch.status === 'done') setSelected((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const shotInstructions = (slot: Slot): string | undefined => {
    const isView = slot.style !== undefined && VIEW_STYLES.includes(slot.style);
    const angle = fashion && !isView ? FASHION_ANGLES[(slot.id - 1) % FASHION_ANGLES.length] : '';
    // What the admin typed always goes along; the suggestion only with the shots it describes.
    const text = isView && typedInstructions === null ? '' : instructions.trim();
    return [text, angle].filter(Boolean).join(' ') || undefined;
  };

  const requestFor = (slot: Slot, from: GenerateProductImageVars['source']): GenerateProductImageVars => ({
    mode: slot.kind === 'main' ? 'polish' : 'showcase',
    source: from,
    // Showcase shots also get the product's other photos, so the AI copies the real product (and not, say,
    // the previous generation of a phone it knows better). The source photo itself is the polished one.
    references:
      slot.kind === 'showcase'
        ? sources.filter((s) => s.url !== source?.url).slice(0, MAX_REFERENCES).map(sourceOf)
        : undefined,
    style: slot.style,
    aspectRatio,
    title: productTitle.trim() || undefined,
    brand: productBrand.trim() || undefined,
    category: parentCategory?.title,
    subcategory: subcategoryTitle,
    description: description.trim() || undefined,
    features: features
      .map((f) => f.trim())
      .filter(Boolean)
      .slice(0, MAX_FEATURES),
    specs: (fashion ? [] : details)
      .filter((d) => d.name.trim() && d.value.trim())
      .slice(0, MAX_SPECS)
      .map((d) => `${d.name.trim()}: ${d.value.trim()}`),
    // Instructions describe the new shots only: the main image is just the source photo polished.
    instructions: slot.kind === 'main' ? undefined : shotInstructions(slot),
    editWallpaper: slot.kind === 'main' && editWallpaper ? true : undefined,
  });

  const sourceOf = (image: ProductImage): GenerateProductImageVars['source'] =>
    image.file ? { file: image.file } : { url: image.url };

  const generate = (run: number, slot: Slot, from: GenerateProductImageVars['source']): Promise<GeneratedImage | null> =>
    generateProductImage(requestFor(slot, from))
      .then(({ image }) => {
        updateSlot(run, slot.id, { status: 'done', image, message: null });
        return image;
      })
      .catch((error: GenerateImageError) => {
        updateSlot(run, slot.id, { status: 'error', message: error?.message ?? null });
        return null;
      });

  // Showcase shots work from the polished photo when there is one: cleaner input, consistent results.
  const showcaseSource = (main: GeneratedImage | null | undefined): GenerateProductImageVars['source'] | null => {
    if (main) return { file: generatedImageToFile(main, 'main') };
    return source ? sourceOf(source) : null;
  };

  const handleGenerate = (): void => {
    if (!source || styles.length === 0 || isGenerating) return;
    const run = ++runRef.current;
    const showcase: Slot[] = Array.from({ length: count }, (_, i) => ({
        id: i + 1,
        kind: 'showcase' as const,
        style: styleForShot(styles, i),
        status: 'pending' as const,
      }));
    setSlots(polishMain ? [{ id: 0, kind: 'main', status: 'pending' }, ...showcase] : showcase);
    setSelected([]);

    // Without polishing, the showcase shots are made straight from the source photo.
    if (!polishMain) {
      const from = sourceOf(source);
      showcase.forEach((slot) => void generate(run, slot, from));
      return;
    }
    void generate(run, { id: 0, kind: 'main', status: 'pending' }, sourceOf(source)).then((main) => {
      if (run !== runRef.current) return;
      if (!main) toast.error(t('image_gen_main_error'));
      const from = showcaseSource(main);
      if (from) showcase.forEach((slot) => void generate(run, slot, from));
    });
  };

  const retry = (slot: Slot): void => {
    const from = slot.kind === 'main' ? (source ? sourceOf(source) : null) : showcaseSource(mainSlot?.image);
    if (!from) return;
    updateSlot(runRef.current, slot.id, { status: 'pending', message: null });
    void generate(runRef.current, slot, from);
  };

  const startOver = (): void => {
    runRef.current++;
    setSlots([]);
    setSelected([]);
  };

  // Discards an uploaded photo; a product photo is only removed from the choices, not from the product.
  const removeSource = (image: ProductImage): void => {
    if (image === upload) {
      URL.revokeObjectURL(image.url);
      setUpload(null);
    } else {
      setHiddenUrls((prev) => [...prev, image.url]);
    }
    setSourceUrl(null);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (upload) URL.revokeObjectURL(upload.url);
    const image = { url: URL.createObjectURL(file), file };
    setUpload(image);
    setSourceUrl(image.url);
  };

  const toggleStyle = (style: ImageStyle): void =>
    setStyles(styles.includes(style) ? styles.filter((s) => s !== style) : [...styles, style]);

  const toggleSelected = (id: number): void =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));

  const chosen = slots.filter((s) => s.status === 'done' && s.image && selected.includes(s.id));

  const handleApply = (): void => {
    if (!onApply || chosen.length === 0) return;
    const stamp = Date.now();
    const toProductImage = (slot: Slot): ProductImage => {
      const file = generatedImageToFile(slot.image as GeneratedImage, `ai-${slot.kind}-${stamp}-${slot.id}`);
      return { url: URL.createObjectURL(file), file };
    };
    const main = chosen.find((s) => s.kind === 'main');
    const fromProductPhoto = source !== null && productImages.some((img) => img.url === source.url);
    onApply({
      main: main ? toProductImage(main) : undefined,
      showcase: chosen.filter((s) => s.kind === 'showcase').map(toProductImage),
      replaceUrl: main && fromProductPhoto ? source.url : undefined,
    });
    toast.success(t('image_gen_added', { count: chosen.length }));
    startOver();
    onClose();
  };

  const download = (slot: Slot): void => {
    if (!slot.image) return;
    const link = document.createElement('a');
    link.href = toDataUri(slot.image);
    link.download = `ai-${slot.kind}-${slot.id}.${EXTENSIONS[slot.image.mimeType] ?? 'png'}`;
    link.click();
  };

  const pillClass = (active: boolean): string =>
    `px-2.5 py-1 rounded-md text-[12px] font-semibold border transition-colors cursor-pointer ${
      active
        ? 'bg-[#004ac6] border-[#004ac6] text-white dark:bg-blue-600 dark:border-blue-600'
        : 'bg-white dark:bg-slate-900 border-[#dce9ff] dark:border-slate-700 text-[#565e74] dark:text-slate-300 hover:border-[#004ac6]'
    }`;

  const renderSlot = (slot: Slot): React.ReactNode => {
    const label = slot.kind === 'main' ? t('image_gen_main_label') : t(STYLE_LABEL_KEYS[slot.style as ImageStyle]);
    const active = slot.status === 'done' && selected.includes(slot.id);
    const frameClass = slot.kind === 'main' ? 'aspect-[4/3]' : 'aspect-square';
    return (
      <div
        key={slot.id}
        data-testid={`slot-${slot.id}`}
        className={`relative rounded-xl overflow-hidden border-2 ${
          active ? 'border-[#004ac6] ring-2 ring-[#004ac6]/30' : 'border-slate-200 dark:border-slate-700'
        } ${slot.kind === 'main' ? 'col-span-2' : ''}`}
      >
        {slot.status === 'done' && slot.image ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={active}
            aria-label={label}
            onClick={() => toggleSelected(slot.id)}
            className="block w-full cursor-pointer"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={toDataUri(slot.image)} alt="" className={`w-full object-contain bg-[#f8f9ff] dark:bg-slate-900 ${frameClass}`} />
          </button>
        ) : (
          <div
            className={`w-full flex flex-col items-center justify-center gap-2 p-3 text-center bg-[#f8f9ff] dark:bg-slate-900 ${frameClass}`}
          >
            {slot.status === 'pending' ? (
              <>
                <Icon name="progress_activity" className="text-[22px] text-[#004ac6] dark:text-blue-300 animate-spin" />
                <span className="text-[11.5px] text-[#565e74] dark:text-slate-400">
                  {slot.kind === 'main' ? t('image_gen_polishing') : t('image_gen_waiting')}
                </span>
              </>
            ) : (
              <>
                <Icon name="error" className="text-[22px] text-[#ba1a1a] dark:text-red-400" />
                <span className="text-[11.5px] text-[#ba1a1a] dark:text-red-400 line-clamp-3">
                  {slot.message || t('image_gen_slot_error')}
                </span>
                <button
                  type="button"
                  onClick={() => retry(slot)}
                  aria-label={`${t('image_gen_retry')} ${label}`}
                  className="px-2 py-1 rounded-md bg-white dark:bg-slate-800 border border-[#dce9ff] dark:border-slate-700 text-[11.5px] font-semibold text-[#004ac6] dark:text-blue-300 cursor-pointer"
                >
                  {t('image_gen_retry')}
                </button>
              </>
            )}
          </div>
        )}
        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-px rounded bg-black/60 text-white text-[10.5px] font-semibold pointer-events-none">
          {label}
        </span>
        {active && (
          <span className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-[#004ac6] text-white flex items-center justify-center pointer-events-none">
            <Icon name="check" className="text-[13px]" />
          </span>
        )}
        {slot.status === 'done' && (
          <button
            type="button"
            onClick={() => download(slot)}
            aria-label={`${t('image_gen_download')} ${label}`}
            title={t('image_gen_download')}
            className="absolute top-1.5 right-1.5 p-1 rounded-md bg-white/90 dark:bg-slate-800/90 text-[#004ac6] dark:text-blue-300 cursor-pointer"
          >
            <Icon name="download" className="text-[15px]" />
          </button>
        )}
      </div>
    );
  };

  const renderSettings = (): React.ReactNode => (
    <>
      <div className="flex flex-col gap-1.5">
        <span className={SECTION_LABEL_CLASS}>{t('image_gen_source')}</span>
        <p className="text-[11.5px] text-[#565e74] dark:text-slate-400">{t('image_gen_source_hint')}</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('image_gen_source')}>
          {sources.map((img, idx) => {
            const active = source?.url === img.url;
            const label = img === upload ? t('image_gen_source_uploaded') : t('image_gen_source_n', { n: idx + 1 });
            return (
              <div key={`${idx}-${img.url.slice(-24)}`} className="relative">
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={label}
                  onClick={() => setSourceUrl(img.url)}
                  className={`relative w-16 h-16 rounded-lg overflow-hidden border-2 cursor-pointer transition-colors ${
                    active ? 'border-[#004ac6] ring-2 ring-[#004ac6]/30' : 'border-slate-200 dark:border-slate-700 opacity-60 hover:opacity-100'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" className="w-full h-full object-cover bg-white" />
                </button>
                {active && (
                  <button
                    type="button"
                    onClick={() => removeSource(img)}
                    aria-label={t('image_gen_remove_source', { title: label })}
                    title={t('image_gen_remove_source', { title: label })}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-black/70 hover:bg-black/90 text-white rounded-full flex items-center justify-center cursor-pointer shadow-sm"
                  >
                    <Icon name="close" className="text-[13px]" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-16 h-16 rounded-lg border-2 border-dashed border-[#dce9ff] dark:border-slate-700 text-[#004ac6] dark:text-blue-300 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer hover:border-[#004ac6]"
          >
            <Icon name="upload_file" className="text-[18px]" />
            {t('image_gen_upload')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif,.avif"
            onChange={handleUpload}
            className="hidden"
            data-testid="image-gen-upload"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={polishMain}
            onChange={(e) => setPolishMain(e.target.checked)}
            className="mt-0.5 accent-[#004ac6]"
          />
          <span className="flex flex-col gap-0.5">
            <span className={SECTION_LABEL_CLASS}>{t('image_gen_polish_main')}</span>
            <span className="text-[11.5px] text-[#565e74] dark:text-slate-400">{t('image_gen_polish_main_hint')}</span>
          </span>
        </label>
        {/* Only applies on top of the polish, so it is off and locked while polishing is. */}
        <label className={`flex items-start gap-2 ${polishMain ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
          <input
            type="checkbox"
            checked={polishMain && editWallpaper}
            disabled={!polishMain}
            onChange={(e) => setEditWallpaper(e.target.checked)}
            className="mt-0.5 accent-[#004ac6]"
          />
          <span className="flex flex-col gap-0.5">
            <span className={SECTION_LABEL_CLASS}>{t('image_gen_edit_wallpaper')}</span>
            <span className="text-[11.5px] text-[#565e74] dark:text-slate-400">{t('image_gen_edit_wallpaper_hint')}</span>
          </span>
        </label>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="image-gen-subcategory" className={SECTION_LABEL_CLASS}>
          {t('subcategory')}
        </label>
        <select
          id="image-gen-subcategory"
          value={subcategory || ''}
          onChange={(e) => setSubcategory(Number(e.target.value))}
          className="w-full px-3 py-2 rounded-lg border border-[#dce9ff] dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-[#0b1c30] dark:text-white"
        >
          <option value="">{t('image_gen_no_subcategory')}</option>
          {subcategoryOptions.map((c) => (
            <optgroup key={c.id} label={c.title}>
              {c.subcategories.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={SECTION_LABEL_CLASS}>{t('image_gen_styles')}</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('image_gen_styles')}>
          {availableStyles.map((style) => (
            <button
              key={style}
              type="button"
              role="checkbox"
              aria-checked={styles.includes(style)}
              onClick={() => toggleStyle(style)}
              className={`${pillClass(styles.includes(style))} inline-flex items-center gap-1`}
            >
              <Icon name={STYLE_ICONS[style]} className="text-[14px]" />
              {t(style === 'worn' && !fashion ? 'image_gen_style_in_use' : STYLE_LABEL_KEYS[style])}
            </button>
          ))}
        </div>
        {styles.length === 0 && <span className="text-[11.5px] text-[#ba1a1a] dark:text-red-400">{t('image_gen_pick_style')}</span>}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={SECTION_LABEL_CLASS}>{t('image_gen_count')}</span>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('image_gen_count')}>
          {SHOWCASE_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={count === n}
              onClick={() => setCount(n)}
              className={`${pillClass(count === n)} min-w-9`}
            >
              {n}
            </button>
          ))}
        </div>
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

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="image-gen-instructions" className={SECTION_LABEL_CLASS}>
            {t('image_gen_instructions')}
          </label>
          <span className="text-[11px] text-[#565e74] dark:text-slate-400">
            {instructions.length} / {MAX_INSTRUCTIONS_LENGTH}
          </span>
        </div>
        <textarea
          id="image-gen-instructions"
          value={instructions}
          maxLength={MAX_INSTRUCTIONS_LENGTH}
          rows={2}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder={t('image_gen_instructions_placeholder')}
          className="w-full px-3 py-2 rounded-lg border border-[#dce9ff] dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-[#0b1c30] dark:text-white placeholder:text-[#737686] focus:outline-none focus:ring-2 focus:ring-[#004ac6]/30 resize-y"
        />
      </div>
    </>
  );

  const primaryButtonClass =
    'px-4 py-2 bg-[#004ac6] hover:bg-[#003ea8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-[13px] font-semibold rounded-lg shadow-2xs flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    // Closing keeps the session (and lets running generations finish); "Start over" clears it.
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        className="w-full max-w-none sm:max-w-lg flex flex-col gap-4 bg-white dark:bg-[#131b2e] border-[#dce9ff] dark:border-slate-800 p-5 sm:p-6 [&>button]:dark:text-slate-300"
      >
        <SheetHeader className="text-left space-y-0">
          <div className="flex items-center gap-3 pr-6">
            <span className="flex items-center justify-center w-10 h-10 rounded-full bg-[#eff4ff] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300 shrink-0">
              <Icon name="auto_awesome" className="text-[22px]" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white">{t('image_gen_title')}</SheetTitle>
              <SheetDescription className="text-[12.5px] text-[#565e74] dark:text-slate-400">{t('image_gen_subtitle')}</SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4 -mx-1 px-1">
          {slots.length === 0 ? renderSettings() : <div className="grid grid-cols-2 gap-2">{slots.map(renderSlot)}</div>}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-3 border-t border-[#e5eeff] dark:border-slate-800">
          {slots.length === 0 ? (
            <button type="button" onClick={handleGenerate} disabled={!source || styles.length === 0} className={primaryButtonClass}>
              <Icon name="auto_awesome" className="text-[17px]" />
              <span>{t('image_gen_generate', { count: polishMain ? count + 1 : count })}</span>
            </button>
          ) : (
            <>
              {!onApply && (
                <span className="text-[11.5px] text-[#565e74] dark:text-slate-400 sm:mr-auto">{t('image_gen_add_later')}</span>
              )}
              <button
                type="button"
                onClick={startOver}
                className="px-4 py-2 text-[13px] font-semibold rounded-lg border border-[#dce9ff] dark:border-slate-700 text-[#0b1c30] dark:text-white hover:bg-[#eff4ff] dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {t('image_gen_start_over')}
              </button>
              {onApply && (
                <button type="button" onClick={handleApply} disabled={chosen.length === 0} className={primaryButtonClass}>
                  <Icon
                    name={isGenerating ? 'progress_activity' : 'add'}
                    className={`text-[17px] ${isGenerating ? 'animate-spin' : ''}`}
                  />
                  <span>{t('image_gen_add_selected', { count: chosen.length })}</span>
                </button>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
