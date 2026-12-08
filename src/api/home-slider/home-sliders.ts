import { type UseMutationResult, type UseQueryResult, useMutation, useQuery } from '@tanstack/react-query';
import axios from '@/utils/axios';
import type { HomeSlider, HomeSliderPayload, HomeSliderPlatform } from '@/types/home-slider';

export const GET_HOME_SLIDERS_QUERY_KEY = ['GET_HOME_SLIDERS'];

/** Both sliders: storefront (web) and mobile app. */
export const getHomeSliders = async (): Promise<HomeSlider[]> => {
  const { data } = await axios.get<{ sliders: HomeSlider[] }>('/admin/home-sliders');
  return data.sliders;
};

export const useGetHomeSliders = (): UseQueryResult<HomeSlider[]> =>
  useQuery({ queryKey: GET_HOME_SLIDERS_QUERY_KEY, queryFn: getHomeSliders });

export interface SaveHomeSliderVariables {
  platform: HomeSliderPlatform;
  data: HomeSliderPayload;
}

/** Error body: `error` is invalid_mode, invalid_interval, invalid_items, too_many_items, unknown_items (with `ids`), items_required, title_too_long… */
export interface SaveHomeSliderError {
  error?: string;
  ids?: number[];
}

/** Saves one platform's slider; returns it as the admin view lists it. */
export const saveHomeSlider = async ({ platform, data }: SaveHomeSliderVariables): Promise<HomeSlider> => {
  const response = await axios.put<HomeSlider>(`/admin/home-sliders/${platform}`, data);
  return response.data;
};

export const useSaveHomeSlider = (): UseMutationResult<HomeSlider, SaveHomeSliderError, SaveHomeSliderVariables> =>
  useMutation({ mutationFn: saveHomeSlider });
