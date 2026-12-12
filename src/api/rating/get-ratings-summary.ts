import axios from "@/utils/axios";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

export const GET_RATINGS_SUMMARY_QUERY_KEY = ['GET_RATINGS_SUMMARY'];

// The API caches the summary for 5 minutes (RatingSummaryService::CACHE_TTL) and drops that
// cache when a rating is published or taken offline, so refetching sooner is only useful then.
export const RATINGS_SUMMARY_STALE_TIME = 5 * 60 * 1000;

// GET /admin/ratings/summary (RatingSummaryService in the API repo). The average and the star
// breakdown cover live ratings only, the ones customers see.
export interface RatingsSummary {
  average: {
    /** Average of the live ratings, 1 to 5 (two decimals); null when none is live. */
    rating: number | null;
    liveCount: number;
    /** Same over the live ratings left in the last `periodDays`. */
    recentRating: number | null;
    recentCount: number;
    periodDays: number;
  };
  pending: {
    count: number;
    /** When the oldest pending rating was left (ISO 8601), null when none waits. */
    oldestCreatedAt: string | null;
  };
  newRatings: {
    /** Ratings left over the last `periodDays`, live or pending. */
    count: number;
    previousCount: number;
    /** Of those, the ones with a written comment. */
    withComment: number;
    periodDays: number;
  };
  distribution: {
    /** Live ratings per star, keys "5" down to "1". */
    stars: Record<'5' | '4' | '3' | '2' | '1', number>;
    /** 4 and 5 stars, in percent of the live ratings. */
    positiveShare: number | null;
    /** 1 and 2 stars, in percent of the live ratings. */
    negativeShare: number | null;
  };
  generatedAt: string;
}

export const getRatingsSummary = async (): Promise<RatingsSummary> => {
  const response = await axios.get<RatingsSummary>('/admin/ratings/summary');
  return response.data;
};

const useGetRatingsSummary = (): UseQueryResult<RatingsSummary> =>
  useQuery({
    queryKey: GET_RATINGS_SUMMARY_QUERY_KEY,
    queryFn: getRatingsSummary,
    staleTime: RATINGS_SUMMARY_STALE_TIME,
  });

export default useGetRatingsSummary;
export { useGetRatingsSummary };
