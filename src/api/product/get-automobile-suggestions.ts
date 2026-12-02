import axios from '@/utils/axios';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

export const GET_AUTOMOBILE_SUGGESTIONS_QUERY_KEY = 'GET_AUTOMOBILE_SUGGESTIONS';

export interface AutomobileSuggestion {
  id: number;
  automobileType: string | null;
  brand: string | null;
  model: string | null;
  year: number | null;
  trim: string | null;
  engineType: string | null;
  transmissionType: string | null;
  bodyStyle: string | null;
  score: number;
  /** The product title names this vehicle (model, or brand with one of its years). */
  suggested: boolean;
  alreadyLinked: boolean;
}

export interface AutomobileSuggestionsResponse {
  product: { uid: string; title: string; category: string | null };
  automobiles: AutomobileSuggestion[];
}

// Every vehicle, the ones matching the product title flagged `suggested` and listed first.
export const getAutomobileSuggestions = async (uid: string, q?: string): Promise<AutomobileSuggestionsResponse> => {
  const response = await axios.get<AutomobileSuggestionsResponse>(`/admin/product/${uid}/automobile-suggestions`, { params: q ? { q } : undefined });
  return response.data;
};

export const useGetAutomobileSuggestions = (uid: string | undefined, q = ''): UseQueryResult<AutomobileSuggestionsResponse> =>
  useQuery({
    queryKey: [GET_AUTOMOBILE_SUGGESTIONS_QUERY_KEY, uid, q],
    queryFn: () => getAutomobileSuggestions(uid as string, q),
    enabled: !!uid,
    placeholderData: (previous) => previous,
  });

export default getAutomobileSuggestions;
