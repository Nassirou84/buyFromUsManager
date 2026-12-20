import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";

export interface UpdatePriceVars {
  uid: string;
  newPrice: number;
  usdPrice?: number;
}

// POST /product/change-price { uid, newPrice, usdPrice? }. usdPrice, when given, also replaces the source cost.
const updatePrice = async (uid: string, newPrice: number, usdPrice?: number): Promise<unknown> => {
  try {
    const response = await axios.post<unknown>(`/product/change-price`, {
      newPrice: newPrice,
      uid: uid,
      ...(usdPrice !== undefined ? { usdPrice } : {}),
    });
    return response.data;
  } catch (error) {
    console.error("Failed to update price:", error);
    throw error;
  }
};

const useUpdatePrice = (): UseMutationResult<unknown, unknown, UpdatePriceVars> => {
  return useMutation({
    mutationFn: ({ uid, newPrice, usdPrice }: UpdatePriceVars) =>
      updatePrice(uid, newPrice, usdPrice)
  });
};

export default useUpdatePrice;
export { updatePrice };
