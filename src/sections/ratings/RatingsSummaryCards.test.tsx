import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RatingsSummary } from '@/api/rating/get-ratings-summary';
import { RatingsSummaryCards } from './RatingsSummaryCards';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

const query = {
  data: undefined as RatingsSummary | undefined,
  isLoading: false,
  isError: false,
  isRefetching: false,
  refetch: vi.fn(),
};
vi.mock('@/api/rating/get-ratings-summary', () => ({
  useGetRatingsSummary: () => query,
}));

const summary: RatingsSummary = {
  average: { rating: 4.23, liveCount: 120, recentRating: 3.9, recentCount: 30, periodDays: 30 },
  pending: { count: 5, oldestCreatedAt: new Date(Date.now() - 3 * 3600 * 1000 - 60000).toISOString() },
  newRatings: { count: 36, previousCount: 30, withComment: 21, periodDays: 30 },
  distribution: { stars: { '5': 70, '4': 26, '3': 12, '2': 4, '1': 8 }, positiveShare: 80, negativeShare: 10 },
  generatedAt: new Date().toISOString(),
};

describe('RatingsSummaryCards', () => {
  beforeEach(() => {
    Object.assign(query, { data: undefined, isLoading: false, isError: false, isRefetching: false });
    query.refetch.mockReset();
  });

  it('shows the figures from the summary endpoint', () => {
    query.data = summary;
    render(<RatingsSummaryCards />);

    expect(screen.getByText('4.2 / 5')).toBeInTheDocument();
    // The last 30 days are rated lower than the overall average.
    expect(screen.getByText('ratings_kpi_recent:3.9|30')).toHaveClass('text-[#ba1a1a]');
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('rma_duration_hours:3')).toBeInTheDocument();
    expect(screen.getByText('36')).toBeInTheDocument();
    expect(screen.getByText('+20%')).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
    expect(screen.getByText('ratings_kpi_positive:80%')).toBeInTheDocument();
    expect(screen.getByLabelText('ratings_stars_label:1').parentElement).toHaveTextContent('8');
  });

  it('shows dashes when no rating is live yet', () => {
    query.data = {
      ...summary,
      average: { rating: null, liveCount: 0, recentRating: null, recentCount: 0, periodDays: 30 },
      pending: { count: 0, oldestCreatedAt: null },
      distribution: { stars: { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 }, positiveShare: null, negativeShare: null },
    };
    render(<RatingsSummaryCards />);

    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.queryByText(/ratings_kpi_positive/)).not.toBeInTheDocument();
  });

  it('offers a retry when the summary cannot be loaded', () => {
    query.isError = true;
    render(<RatingsSummaryCards />);

    expect(screen.getByRole('alert')).toHaveTextContent('ratings_kpi_failed');
    fireEvent.click(screen.getByRole('button', { name: 'ratings_retry' }));
    expect(query.refetch).toHaveBeenCalledTimes(1);
  });
});
