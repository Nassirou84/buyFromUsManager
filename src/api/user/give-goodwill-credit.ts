import axios from "@/utils/axios";
import { useMutation, type UseMutationResult } from "@tanstack/react-query";

/** The only amounts the backend accepts (GoodwillCreditService::AMOUNTS). */
export const GOODWILL_CREDIT_AMOUNTS = [2500, 5000, 7500, 10000] as const;
export type GoodwillCreditAmount = (typeof GOODWILL_CREDIT_AMOUNTS)[number];

export interface GiveGoodwillCreditVars {
  /** User id of the customer. */
  customerId: string | number;
  amount: GoodwillCreditAmount;
}

export interface GiveGoodwillCreditResponse {
  amount: number;
  /** Customer balance after the credit. */
  balance: number;
  createdAt: string | null;
}

// POST /admin/customers/{id}/goodwill-credit { amount } (admin only). Adds the store credit and emails the customer.
// Errors: invalid_amount (400), customer_not_found (404), not_a_customer (422, staff account),
// recent_goodwill_credit (409, one was given less than a minute ago).
export const giveGoodwillCredit = async ({ customerId, amount }: GiveGoodwillCreditVars): Promise<GiveGoodwillCreditResponse> => {
  const response = await axios.post<GiveGoodwillCreditResponse>(`/admin/customers/${customerId}/goodwill-credit`, { amount });
  return response.data;
};

export const useGiveGoodwillCredit = (): UseMutationResult<GiveGoodwillCreditResponse, unknown, GiveGoodwillCreditVars> =>
  useMutation({
    mutationFn: giveGoodwillCredit,
  });

export default useGiveGoodwillCredit;
