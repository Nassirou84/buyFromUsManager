import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";

export interface UpdatePriceVars {
  uid: string;
  newPrice: number;
  usdPrice?: number;
  variants?: VariantPriceUpdate[];
}

/** A variant whose final price or source cost changed. */
export interface VariantPriceUpdate {
  id: string;
  title: string;
  price: number;
  sourcePrice?: number;
  sourceId?: string;
}

// POST /product/change-price { uid, newPrice, usdPrice? }. usdPrice, when given, also replaces the source cost.
const updatePrice = async (uid: string, newPrice: number, usdPrice?: number, variants?: VariantPriceUpdate[]): Promise<unknown> => {
  try {
    const response = await axios.post<unknown>(`/product/change-price`, {
      newPrice: newPrice,
      uid: uid,
      ...(usdPrice !== undefined ? { usdPrice } : {}),
      ...(variants?.length ? { variants } : {}),
    });
    return response.data;
  } catch (error) {
    console.error("Failed to update price:", error);
    throw error;
  }
};

const useUpdatePrice = (): UseMutationResult<unknown, unknown, UpdatePriceVars> => {
  return useMutation({
    mutationFn: ({ uid, newPrice, usdPrice, variants }: UpdatePriceVars) =>
      updatePrice(uid, newPrice, usdPrice, variants)
  });
};

export default useUpdatePrice;
export { updatePrice };
