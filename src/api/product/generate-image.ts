import axios from '@/utils/axios';

export const IMAGE_ASPECT_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9'] as const;
export type ImageAspectRatio = (typeof IMAGE_ASPECT_RATIOS)[number];

/** Showcase shot types; the backend holds the art direction of each (MetaAiService::IMAGE_STYLES). */
export const IMAGE_STYLES = ['worn', 'specs', 'lifestyle', 'studio', 'detail', 'back', 'side', 'ports'] as const;
export type ImageStyle = (typeof IMAGE_STYLES)[number];

/** `quick` is a basic clean-up by the server, without AI; `polish` cleans the source photo into the main image; `showcase` stages the product in a new shot. */
export type ImageMode = 'polish' | 'quick' | 'showcase';

export interface GenerateProductImageVars {
  mode: ImageMode;
  /** The photo to work from: an uploaded file, or a remote url the backend downloads. */
  source: { file: File } | { url: string };
  /**
   * Showcase only: other photos of the same product (at most 3 are used), so the AI copies the real product
   * instead of drawing it from memory (a new model would otherwise come out as an older one it knows).
   */
  references?: Array<{ file: File } | { url: string }>;
  /** Required for showcase shots. */
  style?: ImageStyle;
  aspectRatio?: ImageAspectRatio;
  title?: string;
  brand?: string;
  category?: string;
  subcategory?: string;
  /**
   * Product details already filled in (before generating), so the AI gets the exact model, colour, material and
   * size right. Any text it draws on the image is written in French.
   */
  description?: string;
  features?: string[];
  /** "Name: value" lines: callouts on specs displays, facts for precision on other shots. */
  specs?: string[];
  instructions?: string;
  /**
   * Polish only: a laptop's screen gets its system's default wallpaper (a well-known game on a gaming laptop), and
   * its stickers are cleaned up to the processor and graphics card ones, added when missing for a chip named in `specs`.
   */
  editWallpaper?: boolean;
  /** Polish only: a variant's specs (electronics), shown on a small card at the bottom of its image. */
  variantSpecs?: string[];
}

export interface GeneratedImage {
  mimeType: string;
  /** base64, without the data: prefix */
  data: string;
}

export interface GenerateProductImageResponse {
  image: GeneratedImage;
  /** Any text the model returned alongside the image. */
  text: string | null;
}

/** Error body from the backend; `message` carries the model's text when it returned no image (422). */
export interface GenerateImageError {
  error?: string;
  message?: string | null;
}

// One image per call, so the page can show each result as soon as it is ready.
export const generateProductImage = async ({
  mode,
  source,
  references = [],
  style,
  aspectRatio,
  title,
  brand,
  category,
  subcategory,
  description,
  features = [],
  specs = [],
  instructions,
  editWallpaper,
  variantSpecs = [],
}: GenerateProductImageVars): Promise<GenerateProductImageResponse> => {
  const fd = new FormData();
  fd.append('mode', mode);
  if ('file' in source) fd.append('image', source.file, source.file.name);
  else fd.append('imageUrl', source.url);
  references.forEach((ref) => {
    if ('file' in ref) fd.append('referenceImages[]', ref.file, ref.file.name);
    else fd.append('referenceUrls[]', ref.url);
  });
  if (style) fd.append('style', style);
  if (aspectRatio) fd.append('aspectRatio', aspectRatio);
  if (title) fd.append('title', title);
  if (brand) fd.append('brand', brand);
  if (category) fd.append('category', category);
  if (subcategory) fd.append('subcategory', subcategory);
  if (description) fd.append('description', description);
  features.forEach((feature) => fd.append('features[]', feature));
  specs.forEach((spec) => fd.append('specs[]', spec));
  if (instructions) fd.append('instructions', instructions);
  if (editWallpaper) fd.append('editWallpaper', '1');
  variantSpecs.forEach((spec) => fd.append('variantSpecs[]', spec));

  const response = await axios.post<GenerateProductImageResponse>('/meta-ai/generate-image', fd);
  return response.data;
};

export default generateProductImage;
