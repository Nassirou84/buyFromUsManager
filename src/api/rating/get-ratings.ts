import axios from "@/utils/axios";
import { keepPreviousData, useQuery, type UseQueryResult } from "@tanstack/react-query";

export const GET_RATINGS_QUERY_KEY = 'GET_RATINGS';
// Matches paginationItemsPerPage on the backend collection.
export const RATINGS_PAGE_SIZE = 20;

// One item of GET /admin/ratings (rating:read:admin). Product, customer and order are
// flattened summaries computed on the Rating entity.
export interface ApiRating {
  id: number;
  uid: string;
  /** 1 to 5. */
  rate: number;
  content?: string | null;
  tags?: string[] | null;
  /** Public image URLs attached by the customer. */
  images?: string[] | null;
  createdAt: string;
  /** False while the rating is pending moderation. */
  isLive: boolean;
  productSummary?: {
    uid?: string | null;
    title?: string | null;
    slug?: string | null;
    coverImage?: string | null;
  } | null;
  ratedBySummary?: { fullName?: string | null; email?: string | null } | null;
  orderUid?: string | null;
}

interface RatingsCollection {
  member?: ApiRating[];
  'hydra:member'?: ApiRating[];
  totalItems?: number;
  'hydra:totalItems'?: number;
}

export interface RatingsPage {
  ratings: ApiRating[];
  totalItems: number;
}

// GET /admin/ratings (HOST_API already includes /api), admin only. Every rating, live
// or pending, sorted by createdAt desc on the backend.
export const getRatings = async (page: number): Promise<RatingsPage> => {
  const response = await axios.get<RatingsCollection>('/admin/ratings', { params: { page } });
  const data = response.data;
  return {
    ratings: data.member ?? data['hydra:member'] ?? [],
    totalItems: data.totalItems ?? data['hydra:totalItems'] ?? 0,
  };
};

const useGetRatings = (page = 1): UseQueryResult<RatingsPage> =>
  useQuery({
    queryKey: [GET_RATINGS_QUERY_KEY, page],
    queryFn: () => getRatings(page),
    placeholderData: keepPreviousData,
  });

export { useGetRatings };
export default useGetRatings;
