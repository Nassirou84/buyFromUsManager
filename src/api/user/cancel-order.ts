import axios from "@/utils/axios";
import { useMutation } from "@tanstack/react-query";

export type OrderCancellationResolution = "refund" | "credit";

export interface CancelOrderResult {
  message: string;
  resolution: OrderCancellationResolution | null;
  /** false when the order was cancelled but the cancellation email could not be sent. */
  customerNotified: boolean;
}

// POST /admin/orders/{uid}/cancel. `resolution` is required when the customer paid
// anything: "refund" sends the card / mobile money part back to the payment method
// (any store credit part goes back as credit), "credit" gives everything back as
// store credit. What is possible comes from GET /admin/orders/{uid}/cancellation-options.
// Omitted only for an unpaid order. Returns { message, resolution } on success, or
// { error } (400) on failure — see OrderController::cancelOrder in the API repo.
const cancelOrder = async (uid: string, resolution?: OrderCancellationResolution): Promise<CancelOrderResult> => {
  try {
    const response = await axios.post<CancelOrderResult>(`/admin/orders/${uid}/cancel`, resolution ? { resolution } : {});
    return response.data;
  } catch (error) {
    console.error("Failed to cancel order:", error);
    throw error;
  }
};

const useCancelOrder = () =>
  useMutation({
    mutationFn: ({ uid, resolution }: { uid: string; resolution?: OrderCancellationResolution }) =>
      cancelOrder(uid, resolution),
  });

export default useCancelOrder;
export { cancelOrder };
