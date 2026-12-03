import { type UseMutationResult, useMutation } from '@tanstack/react-query';
import axios from '@/utils/axios';

/** Mirrors AdminResourceUploadController::TYPES / PURPOSES / MAX_SIZES on the backend. */
export const RESOURCE_TYPES = ['image', 'video', 'document'] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_PURPOSES = ['campaign', 'banner', 'customer_support', 'other'] as const;
export type ResourcePurpose = (typeof RESOURCE_PURPOSES)[number];

export const RESOURCE_MAX_BYTES: Record<ResourceType, number> = {
  image: 10 * 1024 * 1024,
  video: 100 * 1024 * 1024,
  document: 25 * 1024 * 1024,
};

/** What the file picker offers per type; the backend checks the real content. */
export const RESOURCE_ACCEPT: Record<ResourceType, string> = {
  image: 'image/jpeg,image/png,image/webp,image/gif,image/avif,.avif',
  video: 'video/mp4,video/webm,video/quicktime,.mov',
  document: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt',
};

export interface UploadResourceVars {
  file: File;
  type: ResourceType;
  purpose: ResourcePurpose;
  /** Upload progress, 0 to 100. */
  onProgress?: (percent: number) => void;
}

export interface UploadedResource {
  /** Full public link to the file in the bucket. */
  url: string;
  name: string;
  type: ResourceType;
  purpose: ResourcePurpose;
  mimeType: string;
  size: number;
}

/** Error body: `error` is one of invalid_type, invalid_purpose, no_file, file_too_large, unsupported_file_type. */
export interface UploadResourceError {
  error?: string;
  maxBytes?: number;
}

export const uploadResource = async ({ file, type, purpose, onProgress }: UploadResourceVars): Promise<UploadedResource> => {
  const fd = new FormData();
  fd.append('file', file, file.name);
  fd.append('type', type);
  fd.append('purpose', purpose);

  const response = await axios.post<UploadedResource>('/admin/resources/upload', fd, {
    onUploadProgress: (event) => {
      if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100));
    },
  });
  return response.data;
};

export const useUploadResource = (): UseMutationResult<UploadedResource, UploadResourceError, UploadResourceVars> =>
  useMutation<UploadedResource, UploadResourceError, UploadResourceVars>({ mutationFn: uploadResource });

export default uploadResource;
