import axios from '@/utils/axios';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';

export const IMAGE_ASPECT_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9'] as const;
export type ImageAspectRatio = (typeof IMAGE_ASPECT_RATIOS)[number];

export interface GenerateImageVars {
  prompt: string;
  aspectRatio?: ImageAspectRatio;
  /** Reference images uploaded from the browser. */
  files?: File[];
  /** Remote reference images (e.g. scraped photos); the backend downloads them. At most 4 references in all. */
  urls?: string[];
}

export interface GeneratedImage {
  mimeType: string;
  /** base64, without the data: prefix */
  data: string;
}

export interface GenerateImageResponse {
  images: GeneratedImage[];
  /** Any text the model returned alongside the image. */
  text: string | null;
}

/** Error body from the backend; `message` carries the model's text when it returned no image (422). */
export interface GenerateImageError {
  error?: string;
  message?: string | null;
}

export const generateImage = async ({ prompt, aspectRatio, files = [], urls = [] }: GenerateImageVars): Promise<GenerateImageResponse> => {
  const fd = new FormData();
  fd.append('prompt', prompt);
  if (aspectRatio) fd.append('aspectRatio', aspectRatio);
  files.forEach((file) => fd.append('images[]', file, file.name));
  urls.forEach((url) => fd.append('imageUrls[]', url));

  const response = await axios.post<GenerateImageResponse>('/gemini/generate-image', fd);
  return response.data;
};

export const useGenerateImage = (): UseMutationResult<GenerateImageResponse, GenerateImageError, GenerateImageVars> =>
  useMutation({
    mutationFn: generateImage,
  });

export default generateImage;
