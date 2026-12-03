import axios from "@/utils/axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// Support recovery of a customer's devices (API: /admin/customers/{id}/devices, ROLE_ADMIN).
// A customer who lost all their trusted devices signs in on a new device (it shows up as
// "pending"); support checks their identity here, and the device becomes trusted after the
// waiting period, while the customer's devices and email are alerted.

export type RecoveryDevice = {
  id: number;
  name: string;
  status: "trusted" | "pending" | "revoked";
  deviceType: "web" | "mobile" | null;
  platform: string | null;
  userAgent: string | null;
  keyBound: boolean;
  loginVerified?: boolean;
  trustScheduledAt?: string | null;
  trustScheduledReason?: "email_verification" | "support_recovery" | null;
  lastSeenAt: string | null;
  trustedAt: string | null;
  createdAt: string | null;
};

export type DeviceRecoveryRecord = {
  uid: string;
  status: "scheduled" | "completed" | "cancelled";
  deviceId: number | null;
  deviceName: string | null;
  checks: Record<string, boolean>;
  note: string | null;
  performedBy: string | null;
  scheduledFor: string;
  createdAt: string;
  closedAt: string | null;
};

export type DeviceRecoveryOverview = {
  waitHours: number;
  minChecks: number;
  hasSavedCard: boolean;
  hasRecoveryPin: boolean;
  hasTrustedDevice: boolean;
  devices: RecoveryDevice[];
  recoveries: DeviceRecoveryRecord[];
};

export type RecoverDevicePayload = {
  deviceId: number;
  cardLast4?: string;
  recoveryPin?: string;
  phoneVerified: boolean;
  idVerified: boolean;
  lastOrderVerified: boolean;
  note?: string;
};

export const DEVICE_RECOVERY_QUERY_KEY = "DEVICE_RECOVERY";

const base = (customerId: string) => `/admin/customers/${customerId}/devices`;

export const getDeviceRecovery = async (customerId: string): Promise<DeviceRecoveryOverview> =>
  (await axios.get(base(customerId))).data;

export const useGetDeviceRecovery = (customerId: string | undefined, enabled = true) =>
  useQuery({
    queryKey: [DEVICE_RECOVERY_QUERY_KEY, customerId],
    queryFn: () => getDeviceRecovery(customerId as string),
    enabled: enabled && !!customerId,
  });

export const checkCustomerCard = async (customerId: string, last4: string): Promise<{ match: boolean }> =>
  (await axios.post(`${base(customerId)}/check-card`, { last4 })).data;

/** Checks the customer's recovery PIN: 3 wrong answers per day, then locked; the customer is alerted. */
export const checkCustomerPin = async (customerId: string, pin: string): Promise<{ match: boolean }> =>
  (await axios.post(`${base(customerId)}/check-pin`, { pin })).data;

const invalidate = (queryClient: ReturnType<typeof useQueryClient>, customerId: string) =>
  queryClient.invalidateQueries({ queryKey: [DEVICE_RECOVERY_QUERY_KEY, customerId] });

export const useRecoverDevice = (customerId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RecoverDevicePayload) =>
      (await axios.post(`${base(customerId)}/recovery`, payload)).data,
    onSuccess: () => invalidate(queryClient, customerId),
  });
};

export const useCancelDeviceRecovery = (customerId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (uid: string) =>
      (await axios.post(`${base(customerId)}/recoveries/${encodeURIComponent(uid)}/cancel`, {})).data,
    onSuccess: () => invalidate(queryClient, customerId),
  });
};
