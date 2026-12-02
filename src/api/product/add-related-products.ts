import axios from '@/utils/axios';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';

/**
 * How a related product relates to the current one. `main` means "the related product is the main
 * product this one is an accessory of"; the backend stores each link with its meaning on both
 * sides (accessories on the main product, complementary on the accessory).
 */
export type RelationType = 'accessories' | 'main' | 'similar' | 'complementary';

export interface RelatedProductItem {
  uid: string;
  relationType: RelationType;
}

export interface AddRelatedProductsVars {
  uid: string;
  items: RelatedProductItem[];
}

// Links the products both ways; the backend skips the product itself and existing links.
export const addRelatedProducts = async ({ uid, items }: AddRelatedProductsVars): Promise<{ created: number }> => {
  const response = await axios.post<{ created: number }>(`/admin/product/${uid}/related-products`, { items });
  return response.data;
};

export const useAddRelatedProducts = (): UseMutationResult<{ created: number }, unknown, AddRelatedProductsVars> =>
  useMutation({
    mutationFn: addRelatedProducts,
  });

export default addRelatedProducts;
