export type CourierStatus = 'En Route' | 'Available' | 'Off Shift' | 'Near Capacity' | 'Idle at Hub';

export interface Courier {
  id: string;
  name: string;
  status: CourierStatus;
  currentStops: number;
  // Real delivery counts from the drivers-list endpoint.
  assignedCount?: number;
  completedCount?: number;
  email?: string;
  // Whether the driver can currently log in (admin toggle-access flow).
  isGrantedAccess?: boolean;
  // Fleet metadata the backend doesn't model yet; only present on mock/sample couriers.
  vehicleType?: 'electric_car' | 'pedal_bike' | 'local_shipping';
  vehicleNumber?: string;
  zone?: string;
  maxStops?: number;
  batteryPercent?: number;
  nextStopEta?: string;
  currentStopNumber?: number;
  isVipSpecialist?: boolean;
}

export interface DispatchOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  address: string;
  itemsCount: number;
  totalValue: number;
  // Real flag from the order record; priority orders are highlighted in the queue.
  isPriority?: boolean;
  // Fleet/SLA/matching metadata the backend doesn't model; only on mock/sample orders.
  slaRemaining?: string;
  slaMinutes?: number;
  type?: 'VIP White-Glove' | 'Same-Day Express' | 'Standard Concierge';
  matchedCourier?: string;
  matchAffinity?: number;
  matchReason?: string;
  isSelected?: boolean;
}

// An initiated return waiting for a courier to collect it from the customer.
export interface CollectionReturn {
  /** Product return uid. */
  id: string;
  /** Uid of the order the return belongs to. */
  orderRef: string;
  customerName: string;
  phone: string;
  address: string;
  /** Returned units across the return's lines. */
  itemsCount: number;
  refundType: 'refund' | 'credit';
  createdAtStr: string;
  /** A driver refused an earlier pickup; the reason they gave ('' when none). */
  pickupRefused: boolean;
  refusalReason: string;
}

export interface RouteStop {
  id: string;
  stopNumber: number;
  title: string;
  orderNumber?: string;
  status: 'completed' | 'current' | 'upcoming';
  time: string;
  details: string;
  isHighValueVault?: boolean;
}
