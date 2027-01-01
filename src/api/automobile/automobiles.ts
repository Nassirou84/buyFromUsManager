import axios from '@/utils/axios';
import { keepPreviousData, useMutation, useQuery, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';

export const GET_AUTOMOBILES_QUERY_KEY = 'GET_AUTOMOBILES';
export const AUTOMOBILES_PAGE_SIZE = 20;

export const AUTOMOBILE_TYPES = ['car', 'motorcycle', 'van', 'other'] as const;
export type AutomobileType = (typeof AUTOMOBILE_TYPES)[number];

/** A vehicle of the catalogue that automobile products are made compatible with. */
export interface Automobile {
  id: number;
  automobileType: AutomobileType;
  brand: string;
  model: string;
  year: number | null;
  trim: string | null;
  engineType: string | null;
  transmissionType: string | null;
  bodyStyle: string | null;
  /** Optional picture of the vehicle (public URL). */
  imageUrl: string | null;
  /** Products linked to this vehicle. */
  productCount: number;
}

export type AutomobilePayload = Omit<Automobile, 'id' | 'productCount'>;

export interface AutomobilesPage {
  items: Automobile[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AutomobileFilters {
  page: number;
  /** Matches brand, model, trim or year; every word must match. */
  q?: string;
  type?: AutomobileType | '';
}

// GET /admin/automobiles: brand, then model, then newest year first.
export const getAutomobiles = async ({ page, q, type }: AutomobileFilters): Promise<AutomobilesPage> => {
  const { data } = await axios.get<AutomobilesPage>('/admin/automobiles', {
    params: { page, pageSize: AUTOMOBILES_PAGE_SIZE, q: q || undefined, type: type || undefined },
  });
  return data;
};

export const useGetAutomobiles = (filters: AutomobileFilters): UseQueryResult<AutomobilesPage> =>
  useQuery({
    queryKey: [GET_AUTOMOBILES_QUERY_KEY, filters.page, filters.q ?? '', filters.type ?? ''],
    queryFn: () => getAutomobiles(filters),
    placeholderData: keepPreviousData,
  });

interface SaveAutomobileVariables {
  /** Absent to create the vehicle. */
  id?: number;
  data: AutomobilePayload;
}

// POST /admin/automobiles (create) or PATCH /admin/automobiles/{id} (update).
export const saveAutomobile = async ({ id, data }: SaveAutomobileVariables): Promise<Automobile> => {
  const response =
    id === undefined
      ? await axios.post<Automobile>('/admin/automobiles', data)
      : await axios.patch<Automobile>(`/admin/automobiles/${id}`, data);
  return response.data;
};

export const useSaveAutomobile = (): UseMutationResult<Automobile, unknown, SaveAutomobileVariables> =>
  useMutation({ mutationFn: saveAutomobile });

/** Uploads the picture to the bucket and returns its public URL, then saved as the vehicle's `imageUrl`. */
export const uploadAutomobileImage = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await axios.post<{ imageUrl: string }>('/admin/automobile/upload-image', formData);
  return response.data.imageUrl;
};

// DELETE /admin/automobiles/{id}: the vehicle is also unlinked from its products.
export const deleteAutomobile = async (id: number): Promise<{ success: boolean; unlinkedProducts: number }> => {
  const response = await axios.delete<{ success: boolean; unlinkedProducts: number }>(`/admin/automobiles/${id}`);
  return response.data;
};

export const useDeleteAutomobile = (): UseMutationResult<{ success: boolean; unlinkedProducts: number }, unknown, number> =>
  useMutation({ mutationFn: deleteAutomobile });

// Error codes in the rejected body ({ error, field? }):
// - invalid_automobile_type, field_required, field_too_long, invalid_field, invalid_year (422)
// - automobile_already_exists (409): same type, brand, model, year and trim as another vehicle.
// - automobile_not_found (404)
export type AutomobileErrorCode =
  | 'invalid_automobile_type'
  | 'field_required'
  | 'field_too_long'
  | 'invalid_field'
  | 'invalid_year'
  | 'invalid_image_url'
  | 'automobile_already_exists'
  | 'automobile_not_found';

const ERROR_CODES: AutomobileErrorCode[] = [
  'invalid_automobile_type',
  'field_required',
  'field_too_long',
  'invalid_field',
  'invalid_year',
  'invalid_image_url',
  'automobile_already_exists',
  'automobile_not_found',
];

export const getAutomobileErrorCode = (error: unknown): AutomobileErrorCode | null => {
  const code = (error as { error?: unknown } | null)?.error;
  return ERROR_CODES.includes(code as AutomobileErrorCode) ? (code as AutomobileErrorCode) : null;
};
