import axios from '@/utils/axios';
import { type UseMutationResult, type UseQueryResult, useMutation, useQuery } from '@tanstack/react-query';
import type { CollectionProduct } from '@/types/collection';

interface ProductChange { collectionId: number; productId: number }

export const GET_COLLECTION_PRODUCTS_QUERY_KEY = 'GET_COLLECTION_PRODUCTS';

export const getCollectionProducts = async (collectionId: number): Promise<CollectionProduct[]> => {
  const { data } = await axios.get<{ products: CollectionProduct[] }>(`/admin/collections/${collectionId}/products`);
  return data.products;
};

export const useGetCollectionProducts = (collectionId?: number): UseQueryResult<CollectionProduct[]> =>
  useQuery({
    queryKey: [GET_COLLECTION_PRODUCTS_QUERY_KEY, collectionId],
    queryFn: () => getCollectionProducts(collectionId as number),
    enabled: collectionId !== undefined,
  });

/** Adds one product at the end of the collection; resolves to the updated list. */
export const addCollectionProduct = async ({ collectionId, productId }: ProductChange): Promise<CollectionProduct[]> => {
  const { data } = await axios.post<{ products: CollectionProduct[] }>(`/admin/collections/${collectionId}/products`, { productId });
  return data.products;
};

export const removeCollectionProduct = async ({ collectionId, productId }: ProductChange): Promise<CollectionProduct[]> => {
  const { data } = await axios.delete<{ products: CollectionProduct[] }>(`/admin/collections/${collectionId}/products/${productId}`);
  return data.products;
};

export const useAddCollectionProduct = (): UseMutationResult<CollectionProduct[], unknown, ProductChange> =>
  useMutation({ mutationFn: addCollectionProduct });
export const useRemoveCollectionProduct = (): UseMutationResult<CollectionProduct[], unknown, ProductChange> =>
  useMutation({ mutationFn: removeCollectionProduct });
