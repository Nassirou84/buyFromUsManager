import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";

export interface SetRatingLiveVars {
  /** Rating.uid. */
  uid: string;
  /** true publishes the rating on the storefront, false takes it back offline. */
  isLive: boolean;
}

export interface SetRatingLiveResponse {
  uid: string;
  rate: number;
  content: string | null;
  tags: string[];
  images: string[];
  isLive: boolean;
  createdAt: string | null;
}

// PATCH /admin/ratings/{uid}/live { isLive } (admin only). Returns the updated rating.
// Errors: rating_not_found (404), invalid_input / invalid_json (400).
export const setRatingLive = async ({ uid, isLive }: SetRatingLiveVars): Promise<SetRatingLiveResponse> => {
  const response = await axios.patch<SetRatingLiveResponse>(`/admin/ratings/${uid}/live`, { isLive });
  return response.data;
};

export const useSetRatingLive = (): UseMutationResult<SetRatingLiveResponse, unknown, SetRatingLiveVars> =>
  useMutation({
    mutationFn: setRatingLive,
  });

export default useSetRatingLive;
