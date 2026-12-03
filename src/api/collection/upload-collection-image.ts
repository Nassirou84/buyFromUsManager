import axios from '@/utils/axios';

/** Uploads the file to the bucket and returns its public URL, then saved as the collection's `imageUrl`. */
export const uploadCollectionImage = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await axios.post<{ imageUrl: string }>('/admin/collection/upload-image', formData);
  return response.data.imageUrl;
};
