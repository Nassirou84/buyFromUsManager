import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeliveryFleetSummary } from '@/api/order/get-delivery-fleet-summary';
import { FleetSummaryCards, FleetSummaryPill } from './FleetSummary';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

const query = {
  data: undefined as DeliveryFleetSummary | undefined,
  isLoading: false,
  isError: false,
  isRefetching: false,
  refetch: vi.fn(),
};
vi.mock('@/api/order/get-delivery-fleet-summary', () => ({
  useGetDeliveryFleetSummary: () => query,
}));

const summary: DeliveryFleetSummary = {
  drivers: { total: 22, onRoad: 14, busy: 18, free: 4 },
  runs: { open: 31, inProgress: 20, deliveries: 25, collections: 5, redeliveries: 1 },
  queue: { ordersToAssign: 7, priorityOrders: 2, returnsToCollect: 3 },
  performance: { periodDays: 30, completed: 410, completedToday: 16, averageMinutes: 72, onTimeRate: 94.6, scheduledCompleted: 300 },
  generatedAt: new Date().toISOString(),
};

describe('FleetSummary', () => {
  beforeEach(() => {
    Object.assign(query, { data: undefined, isLoading: false, isError: false, isRefetching: false });
    query.refetch.mockReset();
  });

  it('shows the figures from the summary endpoint', () => {
    query.data = summary;
    render(<FleetSummaryCards />);

    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('fleet_of_drivers:22')).toBeInTheDocument();
    // 18 drivers have runs, 14 of them already on the road.
    expect(screen.getByText('fleet_n_waiting_to_start:4')).toBeInTheDocument();
    expect(screen.getByText('31')).toBeInTheDocument();
    expect(screen.getByText('fleet_n_in_progress:20')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('fleet_n_priority:2')).toBeInTheDocument();
    expect(screen.getByText('fleet_n_returns_to_collect:3')).toBeInTheDocument();
    expect(screen.getByText('fleet_duration_hours:1|12')).toBeInTheDocument();
    expect(screen.getByText('fleet_on_time:94.6%')).toBeInTheDocument();
  });

  it('shows the live figures in the header pill', () => {
    query.data = summary;
    render(<FleetSummaryPill />);

    expect(screen.getByText('fleet_active_couriers:14')).toBeInTheDocument();
    expect(screen.getByText('fleet_sla:94.6%')).toBeInTheDocument();
    expect(screen.getByText('fleet_delivered_today:16')).toBeInTheDocument();
  });

  it('shows dashes when nothing was delivered yet', () => {
    query.data = {
      ...summary,
      performance: { periodDays: 30, completed: 0, completedToday: 0, averageMinutes: null, onTimeRate: null, scheduledCompleted: 0 },
    };
    render(
      <>
        <FleetSummaryPill />
        <FleetSummaryCards />
      </>,
    );

    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('fleet_on_time_none')).toBeInTheDocument();
    expect(screen.queryByText(/^fleet_sla/)).not.toBeInTheDocument();
  });

  it('offers a retry when the summary cannot be loaded', () => {
    query.isError = true;
    render(<FleetSummaryCards />);

    expect(screen.getByRole('alert')).toHaveTextContent('fleet_kpi_failed');
    fireEvent.click(screen.getByRole('button', { name: 'fleet_kpi_retry' }));
    expect(query.refetch).toHaveBeenCalledTimes(1);
  });
});
