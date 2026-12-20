import axios from "@/utils/axios";
import { useMutation } from "@tanstack/react-query";

export type ToggleDriverAccessResponse = {
  success: boolean;
  id: number;
  isGrantedAccess: boolean;
};

const toggleDriverAccess = async (id: number): Promise<ToggleDriverAccessResponse> => {
  const response = await axios.patch(`/admin/${id}/toggle-driver-access`);
  return response.data;
};

const useToggleDriverAccess = () => useMutation({
  mutationFn: (id: number) => toggleDriverAccess(id),
});

export { toggleDriverAccess };
export default useToggleDriverAccess;
