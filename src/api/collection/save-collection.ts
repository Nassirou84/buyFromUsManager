import axios from '@/utils/axios';
import { type UseMutationResult, useMutation } from '@tanstack/react-query';
import type { ProductCollection, ProductCollectionPayload } from '@/types/collection';

/** Creates the collection (no id) or updates it; also used to activate / deactivate it. */
export const saveCollection = async ({
  id,
  data,
}: {
  id?: number;
  data: Partial<ProductCollectionPayload>;
}): Promise<ProductCollection> => {
  if (id === undefined) {
    const response = await axios.post<ProductCollection>('/admin/collections', data);
    return response.data;
  }
  const response = await axios.patch<ProductCollection>(`/admin/collections/${id}`, data, {
    headers: { 'Content-Type': 'application/merge-patch+json' },
  });
  return response.data;
};

interface SaveCollectionVariables { id?: number; data: Partial<ProductCollectionPayload> }

const useSaveCollection = (): UseMutationResult<ProductCollection, unknown, SaveCollectionVariables> =>
  useMutation({ mutationFn: saveCollection });

export default useSaveCollection;
