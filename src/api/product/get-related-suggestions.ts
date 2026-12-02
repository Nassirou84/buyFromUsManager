import axios from '@/utils/axios';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { RelationType } from './add-related-products';

export const GET_RELATED_SUGGESTIONS_QUERY_KEY = 'GET_RELATED_SUGGESTIONS';

export interface RelatedProductSuggestion {
  id: number;
  uid: string;
  title: string;
  coverImage: string | null;
  actualPrice: number | null;
  matchedTerms: string[];
  score: number;
  /** e.g. `accessories` when this product's "compatible with …" names the product just added. */
  suggestedRelationType: RelationType;
  alreadyRelated: boolean;
}

export interface RelatedSuggestionsResponse {
  product: { uid: string; title: string; category: string | null };
  isAutomobile: boolean;
  suggestions: RelatedProductSuggestion[];
}

// Products whose title shares keywords with the product's title, or with `q` when the admin searches.
export const getRelatedSuggestions = async (uid: string, q?: string): Promise<RelatedSuggestionsResponse> => {
  const response = await axios.get<RelatedSuggestionsResponse>(`/admin/product/${uid}/related-suggestions`, { params: q ? { q } : undefined });
  return response.data;
};

export const useGetRelatedSuggestions = (uid: string | undefined, q = ''): UseQueryResult<RelatedSuggestionsResponse> =>
  useQuery({
    queryKey: [GET_RELATED_SUGGESTIONS_QUERY_KEY, uid, q],
    queryFn: () => getRelatedSuggestions(uid as string, q),
    enabled: !!uid,
    placeholderData: (previous) => previous,
  });

export default getRelatedSuggestions;
