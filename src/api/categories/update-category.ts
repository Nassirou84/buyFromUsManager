import axios from '@/utils/axios';
import { type UseMutationResult, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Category } from '@/types/category';
import { GET_CATEGORY_KEY } from './get-all-categories';

export type UpdateCategoryData = Partial<Pick<Category, 'title' | 'description' | 'icon'>>;

// PATCH /categories/{id} (API Platform, admin only): only the fields sent are changed.
const updateCategory = async (categoryId: number, data: UpdateCategoryData): Promise<Category> => {
  const response = await axios.patch<Category>(`/categories/${categoryId}`, data, {
    headers: { 'Content-Type': 'application/merge-patch+json' },
  });
  return response.data;
};

const useUpdateCategory = (): UseMutationResult<Category, unknown, { categoryId: number; data: UpdateCategoryData }> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ categoryId, data }: { categoryId: number; data: UpdateCategoryData }) => updateCategory(categoryId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [GET_CATEGORY_KEY] });
    },
  });
};

export default updateCategory;
export { useUpdateCategory };
