import axios from '@/utils/axios';
import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { ProductCollection } from '@/types/collection';

export const GET_COLLECTIONS_QUERY_KEY = ['GET_COLLECTIONS'];

// API Platform returns a plain array for application/json and a Hydra collection for JSON-LD: accept both.
export const getCollections = async (): Promise<ProductCollection[]> => {
  const { data } = await axios.get<ProductCollection[] | { 'hydra:member'?: ProductCollection[]; member?: ProductCollection[] }>('/admin/collections');
  if (Array.isArray(data)) return data;
  return data?.['hydra:member'] ?? data?.member ?? [];
};

const useGetCollections = (): UseQueryResult<ProductCollection[]> =>
  useQuery({
    queryKey: GET_COLLECTIONS_QUERY_KEY,
    queryFn: getCollections,
  });

export default useGetCollections;
