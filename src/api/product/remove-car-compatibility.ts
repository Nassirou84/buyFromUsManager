import axios from '@/utils/axios';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';

export interface RemoveCarCompatibilityVars {
  uid: string;
  automobileId: number;
}

export const removeCarCompatibility = async ({ uid, automobileId }: RemoveCarCompatibilityVars): Promise<{ removed: number }> => {
  const response = await axios.delete<{ removed: number }>(`/admin/product/${uid}/car-compatibilities/${automobileId}`);
  return response.data;
};

export const useRemoveCarCompatibility = (): UseMutationResult<{ removed: number }, unknown, RemoveCarCompatibilityVars> =>
  useMutation({
    mutationFn: removeCarCompatibility,
  });

export default removeCarCompatibility;
