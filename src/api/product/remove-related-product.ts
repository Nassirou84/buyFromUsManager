import axios from '@/utils/axios';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';

export interface RemoveRelatedProductVars {
  uid: string;
  relatedUid: string;
}

// Unlinks the two products in both directions.
export const removeRelatedProduct = async ({ uid, relatedUid }: RemoveRelatedProductVars): Promise<{ removed: number }> => {
  const response = await axios.delete<{ removed: number }>(`/admin/product/${uid}/related-products/${relatedUid}`);
  return response.data;
};

export const useRemoveRelatedProduct = (): UseMutationResult<{ removed: number }, unknown, RemoveRelatedProductVars> =>
  useMutation({
    mutationFn: removeRelatedProduct,
  });

export default removeRelatedProduct;
