import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomersSummary } from '@/api/user/get-customers-summary';
import { CustomersSummaryCards } from './CustomersSummaryCards';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

const query = {
  data: undefined as CustomersSummary | undefined,
  isLoading: false,
  isError: false,
  isRefetching: false,
  refetch: vi.fn(),
};
vi.mock('@/api/user/get-customers-summary', () => ({
  useGetCustomersSummary: () => query,
}));

const summary: CustomersSummary = {
  customers: { count: 1250, orderedRecently: 310, periodDays: 90 },
  newCustomers: { count: 60, previousCount: 48, periodDays: 30 },
  averageBasket: { amount: 18450, orders: 420, currency: 'XOF', periodDays: 90 },
  repeatRate: { rate: 41.8, repeatCustomers: 209, orderingCustomers: 500 },
  generatedAt: new Date().toISOString(),
};

describe('CustomersSummaryCards', () => {
  beforeEach(() => {
    Object.assign(query, { data: undefined, isLoading: false, isError: false, isRefetching: false });
    query.refetch.mockReset();
  });

  it('shows the figures from the summary endpoint', () => {
    query.data = summary;
    render(<CustomersSummaryCards />);

    expect(screen.getByText('1 250')).toBeInTheDocument();
    expect(screen.getByText('customers_kpi_active_note:310|90')).toBeInTheDocument();
    expect(screen.getByText('60')).toBeInTheDocument();
    // 60 sign-ups against 48 the month before.
    expect(screen.getByText('+25%')).toBeInTheDocument();
    expect(screen.getByText('18 450', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('41.8%')).toBeInTheDocument();
    expect(screen.getByText('customers_kpi_repeat_note:209|500')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows dashes when there are no orders to measure', () => {
    query.data = {
      ...summary,
      newCustomers: { count: 3, previousCount: 0, periodDays: 30 },
      averageBasket: { amount: null, orders: 0, currency: 'XOF', periodDays: 90 },
      repeatRate: { rate: null, repeatCustomers: 0, orderingCustomers: 0 },
    };
    render(<CustomersSummaryCards />);

    expect(screen.getAllByText('—')).toHaveLength(2);
    // Nothing to compare the 3 sign-ups with.
    expect(screen.queryByText(/%$/)).not.toBeInTheDocument();
  });

  it('offers a retry when the summary cannot be loaded', () => {
    query.isError = true;
    render(<CustomersSummaryCards />);

    expect(screen.getByRole('alert')).toHaveTextContent('customers_kpi_failed');
    fireEvent.click(screen.getByRole('button', { name: 'customers_kpi_retry' }));
    expect(query.refetch).toHaveBeenCalledTimes(1);
  });
});
