import axios from '@/utils/axios';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { RelationType } from './add-related-products';
import type { AutomobileSuggestion } from './get-automobile-suggestions';

export const GET_PRODUCT_RELATIONS_QUERY_KEY = 'GET_PRODUCT_RELATIONS';

export interface LinkedProduct {
  uid: string;
  title: string;
  coverImage: string | null;
  actualPrice: number | null;
  /** As seen from this product: `main` when the other product is the one this is an accessory of. */
  relationType: RelationType;
}

export type LinkedAutomobile = Omit<AutomobileSuggestion, 'score' | 'suggested' | 'alreadyLinked'>;

export interface ProductRelationsResponse {
  product: { uid: string; title: string; category: string | null };
  isAutomobile: boolean;
  related: LinkedProduct[];
  automobiles: LinkedAutomobile[];
}

// The product's current related products and compatible vehicles.
export const getProductRelations = async (uid: string): Promise<ProductRelationsResponse> => {
  const response = await axios.get<ProductRelationsResponse>(`/admin/product/${uid}/relations`);
  return response.data;
};

export const useGetProductRelations = (uid: string | undefined): UseQueryResult<ProductRelationsResponse> =>
  useQuery({
    queryKey: [GET_PRODUCT_RELATIONS_QUERY_KEY, uid],
    queryFn: () => getProductRelations(uid as string),
    enabled: !!uid,
  });

export default getProductRelations;
