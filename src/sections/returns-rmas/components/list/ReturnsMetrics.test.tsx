import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductReturnsSummary } from '@/api/returns/get-product-returns-summary';
import { ReturnsMetrics } from './ReturnsMetrics';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));
vi.mock('@/utils/lodash', () => ({
  formatWithCurrency: (value: number) => `${value} XOF`,
}));

const query = {
  data: undefined as ProductReturnsSummary | undefined,
  isLoading: false,
  isError: false,
  isRefetching: false,
  refetch: vi.fn(),
};
vi.mock('@/api/returns/get-product-returns-summary', () => ({
  useGetProductReturnsSummary: () => query,
}));

const summary: ProductReturnsSummary = {
  open: { count: 3, createdToday: 2, awaitingPickup: 1, pickupsRefused: 0 },
  inspection: {
    count: 1,
    itemsPendingDecision: 1,
    oldestOpenedAt: new Date(Date.now() - (2 * 24 + 5) * 3600 * 1000 - 60000).toISOString(),
  },
  refundedToday: { amount: 5000, count: 1, currency: 'XOF', refundsNeedingAttention: 1 },
  returnRate: {
    rate: 1.8,
    previousRate: 2.1,
    periodDays: 30,
    topReason: { code: 'rr.reason_defective', share: 60 },
  },
  generatedAt: new Date().toISOString(),
};

describe('ReturnsMetrics', () => {
  beforeEach(() => {
    Object.assign(query, { data: undefined, isLoading: false, isError: false, isRefetching: false });
    query.refetch.mockReset();
  });

  it('shows the figures from the summary endpoint', () => {
    query.data = summary;
    render(<ReturnsMetrics />);

    expect(screen.getByText('rma_today_delta:2')).toBeInTheDocument();
    expect(screen.getByText('rma_returns_count:1', { selector: '.font-semibold' })).toBeInTheDocument();
    expect(screen.getByText('rma_items_to_decide:1')).toBeInTheDocument();
    expect(screen.getByText('rma_duration_days_hours:2|5')).toBeInTheDocument();
    expect(screen.getByText('5000 XOF')).toBeInTheDocument();
    expect(screen.getByText('1.8%')).toBeInTheDocument();
    // The rate went down 0.3 points: shown as an improvement.
    expect(screen.getByText('rma_rate_delta:-0.3')).toHaveClass('text-emerald-600');
    expect(screen.getByText('rma_reason_defective (60%)')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('puts refused pickups in front when there are any', () => {
    query.data = { ...summary, open: { ...summary.open, pickupsRefused: 2 } };
    render(<ReturnsMetrics />);

    expect(screen.getByText('rma_pickups_refused:2')).toBeInTheDocument();
    expect(screen.queryByText(/rma_today_delta/)).not.toBeInTheDocument();
  });

  it('shows dashes when there is nothing to measure', () => {
    query.data = {
      ...summary,
      inspection: { count: 0, itemsPendingDecision: 0, oldestOpenedAt: null },
      returnRate: { rate: null, previousRate: null, periodDays: 30, topReason: null },
    };
    render(<ReturnsMetrics />);

    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(screen.queryByText(/rma_rate_delta/)).not.toBeInTheDocument();
    expect(screen.queryByText(/rma_items_to_decide/)).not.toBeInTheDocument();
  });

  it('offers a retry when the summary cannot be loaded', () => {
    query.isError = true;
    render(<ReturnsMetrics />);

    expect(screen.getByRole('alert')).toHaveTextContent('rma_metrics_failed');
    fireEvent.click(screen.getByRole('button', { name: 'rma_metrics_retry' }));
    expect(query.refetch).toHaveBeenCalledTimes(1);
  });
});
