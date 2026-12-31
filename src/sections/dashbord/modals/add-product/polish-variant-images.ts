import { generateProductImage, type GenerateProductImageVars } from '@/api/product/generate-image';
import { generatedImageToFile } from './ImageGenerationModal';
import type { PolishContext } from './polish-context';

/** Downloads a remote image into memory; null when the browser cannot read it (e.g. no CORS headers). */
export const loadImageInMemory = async (url: string, name: string): Promise<File | null> => {
  try {
    const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) return null;
    return new File([blob], name, { type: blob.type });
  } catch {
    return null;
  }
};

// The quick clean-up is done by the server alone: the product details only matter to the AI polish.
const polishRequest = (
  source: GenerateProductImageVars['source'],
  title: string,
  quick: boolean,
  context: PolishContext,
): GenerateProductImageVars => ({
  ...(quick ? {} : context),
  mode: quick ? 'quick' : 'polish',
  source,
  title: title || undefined,
});

/**
 * Polishes one scraped variant image (higher resolution, softer shadows, nothing else changed), returned as PNG or JPEG.
 * The image goes up from memory; if the browser may not read it, the backend downloads it instead.
 */
export const polishVariantImage = async (url: string, title: string, quick = false, context: PolishContext = {}): Promise<File> => {
  const name = `variant-${Date.now()}`;
  const file = await loadImageInMemory(url, name);
  const source: GenerateProductImageVars['source'] = file ? { file } : { url };
  const { image } = await generateProductImage(polishRequest(source, title, quick, context));
  return generatedImageToFile(image, name);
};

/** Polishes an image the admin just uploaded (variant or product photo); returns the polished file. */
export const polishUploadedImage = async (file: File, title: string, quick = false, context: PolishContext = {}): Promise<File> => {
  const { image } = await generateProductImage(polishRequest({ file }, title, quick, context));
  return generatedImageToFile(image, file.name.replace(/\.[^.]+$/, '') || `image-${Date.now()}`);
};

/** Runs `task` over `items`, at most `limit` at a time. */
export const forEachWithLimit = async <T>(items: T[], limit: number, task: (item: T) => Promise<void>): Promise<void> => {
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const item = items[next++];
      await task(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
};
