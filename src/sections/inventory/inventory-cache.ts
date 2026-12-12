import type { QueryClient } from '@tanstack/react-query';
import { GET_INVENTORY_QUERY_KEY, type InventoryEntry, type InventoryPage } from '@/api/inventory/get-inventory';

/**
 * After an add or an update: patch the entry in every cached page so the list changes at once, then refetch
 * so the server wins (a new entry needs the refetch to find its page and the totals).
 */
export const refreshInventoryCache = (queryClient: QueryClient, entry?: InventoryEntry): void => {
  if (entry) {
    queryClient.setQueriesData<InventoryPage>({ queryKey: [GET_INVENTORY_QUERY_KEY] }, (prev) =>
      prev ? { ...prev, items: prev.items.map((item) => (item.id === entry.id ? entry : item)) } : prev,
    );
  }
  void queryClient.invalidateQueries({ queryKey: [GET_INVENTORY_QUERY_KEY] });
};
