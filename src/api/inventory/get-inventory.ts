import axios from "@/utils/axios";
import { keepPreviousData, useQuery, type UseQueryResult } from "@tanstack/react-query";

export const GET_INVENTORY_QUERY_KEY = 'GET_INVENTORY';
// Matches AdminInventoryController::PAGE_SIZE on the backend.
export const INVENTORY_PAGE_SIZE = 20;

/** Where an inventory entry came from (Inventory::TYPE_* on the backend). */
export type InventorySourceType = 'stock' | 'return' | 'sale';

export interface InventoryProduct {
  id: number;
  uid?: string | null;
  title?: string | null;
  slug?: string | null;
  coverImage?: string | null;
  actualPrice?: number | null;
}

/** One inventory entry as GET /admin/inventory returns it: every field of the entity, with its product and source. */
export interface InventoryEntry {
  id: number;
  quantity: number;
  serialNumber: string | null;
  isAvailable: boolean;
  /** Null when nobody decided yet (older entries). */
  canBeResold: boolean | null;
  createdAt: string | null;
  /** Last time the quantity or flags were changed, null if never. */
  updatedAt: string | null;
  product: InventoryProduct | null;
  source: {
    type: InventorySourceType | string;
    /** For a customer return: the RMA, its order, the condition graded at inspection and the quantity returned. */
    returnUid: string | null;
    orderUid: string | null;
    itemCondition: string | null;
    returnedQuantity: number | null;
    /** For stock added by hand: the admin who added it. */
    addedBy: { fullName: string | null; email: string | null } | null;
  };
}

export interface InventoryFilters {
  type?: InventorySourceType;
  search?: string;
  isAvailable?: boolean;
}

export interface InventoryPage {
  items: InventoryEntry[];
  totalItems: number;
}

// GET /admin/inventory (HOST_API already includes /api), admin only. Newest first.
export const getInventory = async (page: number, filters: InventoryFilters = {}): Promise<InventoryPage> => {
  const response = await axios.get<InventoryPage>('/admin/inventory', {
    params: {
      page,
      type: filters.type || undefined,
      search: filters.search || undefined,
      available: filters.isAvailable === undefined ? undefined : filters.isAvailable ? 1 : 0,
    },
  });
  return { items: response.data.items ?? [], totalItems: response.data.totalItems ?? 0 };
};

export const useGetInventory = (page = 1, filters: InventoryFilters = {}): UseQueryResult<InventoryPage> =>
  useQuery({
    queryKey: [GET_INVENTORY_QUERY_KEY, page, filters],
    queryFn: () => getInventory(page, filters),
    placeholderData: keepPreviousData,
  });

export default useGetInventory;
