import axios from "@/utils/axios";
import { useMutation } from "@tanstack/react-query";

export interface BatchAssignReturnCollectionPayload {
  // Driver (user) id the selected return pickups are assigned to.
  driver_id: number | string;
  // Initiated returns to collect, identified by their uid.
  returns: { uid: string }[];
  // Date the driver is scheduled to collect these returns, as YYYY-MM-DD.
  collection_date: string;
}

interface BatchAssignReturnCollectionResponse {
  message: string;
  processed: number;
}

// POST /admin/batch-assign-return-collection (HOST_API already includes /api) — creates a
// "return_collection" assignment (with a pickup PIN) for each given return. Returns that
// aren't "initiated" or already have a collection assigned are skipped, so `processed`
// can be lower than the number sent. Errors: no_returns_provided, driver_not_found,
// user_is_not_driver, collection_date_is_required, invalid_collection_date.
export const batchAssignReturnCollection = async (
  payload: BatchAssignReturnCollectionPayload,
): Promise<BatchAssignReturnCollectionResponse> => {
  const response = await axios.post('/admin/batch-assign-return-collection', payload);
  return response.data;
};

const useBatchAssignReturnCollection = () =>
  useMutation({
    mutationFn: batchAssignReturnCollection,
  });

export { useBatchAssignReturnCollection };
export default useBatchAssignReturnCollection;
