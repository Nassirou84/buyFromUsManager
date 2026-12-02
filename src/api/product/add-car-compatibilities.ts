import axios from '@/utils/axios';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';

export interface AddCarCompatibilitiesVars {
  uid: string;
  automobileIds: number[];
}

// Marks the product compatible with the vehicles; unknown ids and existing links are skipped.
export const addCarCompatibilities = async ({ uid, automobileIds }: AddCarCompatibilitiesVars): Promise<{ created: number }> => {
  const response = await axios.post<{ created: number }>(`/admin/product/${uid}/car-compatibilities`, { automobileIds });
  return response.data;
};

export const useAddCarCompatibilities = (): UseMutationResult<{ created: number }, unknown, AddCarCompatibilitiesVars> =>
  useMutation({
    mutationFn: addCarCompatibilities,
  });

export default addCarCompatibilities;
