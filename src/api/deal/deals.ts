import axios from '@/utils/axios';
import { type UseMutationResult, type UseQueryResult, useMutation, useQuery } from '@tanstack/react-query';
import type { DealCampaign, DealCampaignPayload, DealProduct, DealProductSettings } from '@/types/deal';

export const GET_DEALS_QUERY_KEY = ['GET_DEALS'];
export const GET_DEAL_PRODUCTS_QUERY_KEY = 'GET_DEAL_PRODUCTS';

// API Platform returns a plain array for application/json and a Hydra collection for JSON-LD: accept both.
export const getDeals = async (): Promise<DealCampaign[]> => {
  const { data } = await axios.get<DealCampaign[] | { 'hydra:member'?: DealCampaign[]; member?: DealCampaign[] }>('/admin/deals');
  if (Array.isArray(data)) return data;
  return data?.['hydra:member'] ?? data?.member ?? [];
};

export const useGetDeals = (): UseQueryResult<DealCampaign[]> => useQuery({ queryKey: GET_DEALS_QUERY_KEY, queryFn: getDeals });

interface SaveDealVariables {
  id?: number;
  data: Partial<DealCampaignPayload>;
}

/** Creates the campaign (no id) or updates it; also used to activate / deactivate it. */
export const saveDeal = async ({ id, data }: SaveDealVariables): Promise<DealCampaign> => {
  if (id === undefined) {
    const response = await axios.post<DealCampaign>('/admin/deals', data);
    return response.data;
  }
  const response = await axios.patch<DealCampaign>(`/admin/deals/${id}`, data, {
    headers: { 'Content-Type': 'application/merge-patch+json' },
  });
  return response.data;
};

export const useSaveDeal = (): UseMutationResult<DealCampaign, unknown, SaveDealVariables> => useMutation({ mutationFn: saveDeal });

/** Uploads the file to the bucket and returns its public URL, then saved as the campaign's `imageUrl`. */
export const uploadDealImage = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await axios.post<{ imageUrl: string }>('/admin/deal/upload-image', formData);
  return response.data.imageUrl;
};

export const getDealProducts = async (dealId: number): Promise<DealProduct[]> => {
  const { data } = await axios.get<{ products: DealProduct[] }>(`/admin/deals/${dealId}/products`);
  return data.products;
};

export const useGetDealProducts = (dealId?: number): UseQueryResult<DealProduct[]> =>
  useQuery({
    queryKey: [GET_DEAL_PRODUCTS_QUERY_KEY, dealId],
    queryFn: () => getDealProducts(dealId as number),
    enabled: dealId !== undefined,
  });

interface DealProductChange {
  dealId: number;
  productId: number;
  settings?: DealProductSettings;
}

/** Each call answers with the deal's updated product list. */
export const addDealProduct = async ({ dealId, productId, settings }: DealProductChange): Promise<DealProduct[]> => {
  const { data } = await axios.post<{ products: DealProduct[] }>(`/admin/deals/${dealId}/products`, { productId, ...settings });
  return data.products;
};

export const updateDealProduct = async ({ dealId, productId, settings }: DealProductChange): Promise<DealProduct[]> => {
  const { data } = await axios.patch<{ products: DealProduct[] }>(`/admin/deals/${dealId}/products/${productId}`, settings ?? {});
  return data.products;
};

export const removeDealProduct = async ({ dealId, productId }: DealProductChange): Promise<DealProduct[]> => {
  const { data } = await axios.delete<{ products: DealProduct[] }>(`/admin/deals/${dealId}/products/${productId}`);
  return data.products;
};

export const useAddDealProduct = (): UseMutationResult<DealProduct[], unknown, DealProductChange> => useMutation({ mutationFn: addDealProduct });
export const useUpdateDealProduct = (): UseMutationResult<DealProduct[], unknown, DealProductChange> => useMutation({ mutationFn: updateDealProduct });
export const useRemoveDealProduct = (): UseMutationResult<DealProduct[], unknown, DealProductChange> => useMutation({ mutationFn: removeDealProduct });
