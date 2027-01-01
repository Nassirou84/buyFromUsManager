import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ReturnsFilterBar } from './ReturnsFilterBar';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string) => key }),
}));

const renderBar = (statusCounts?: Record<string, number>, onDropOffFilterChange = vi.fn()): void => {
  render(
    <ReturnsFilterBar
      dropOffFilter="all"
      onDropOffFilterChange={onDropOffFilterChange}
      activeTab="All"
      onTabChange={vi.fn()}
      searchQuery=""
      onSearchChange={vi.fn()}
      refundFilter="all"
      onRefundFilterChange={vi.fn()}
      statusCounts={statusCounts}
    />,
  );
};

describe('ReturnsFilterBar', () => {
  it('shows the count of each status, and their total on All', () => {
    renderBar({ initiated: 3, collected: 1, completed: 2 });

    expect(screen.getByTestId('status-count-initiated')).toHaveTextContent('3');
    expect(screen.getByTestId('status-count-collected')).toHaveTextContent('1');
    expect(screen.getByTestId('status-count-completed')).toHaveTextContent('2');
    expect(screen.getByTestId('status-count-All')).toHaveTextContent('6');
  });

  it('lists only the statuses the backend uses', () => {
    renderBar({ initiated: 0, collected: 0, completed: 0 });

    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'rma_tab_all0',
      'rma_status_initiated0',
      'rma_status_collected0',
      'rma_status_completed0',
    ]);
  });

  it('shows 0 for a status with no returns yet', () => {
    renderBar({ initiated: 2 });

    expect(screen.getByTestId('status-count-completed')).toHaveTextContent('0');
  });

  it('shows no counts until the summary has loaded', () => {
    renderBar();

    expect(screen.queryByTestId('status-count-All')).not.toBeInTheDocument();
  });

  it('offers the drop-off filter with every status the cards show', () => {
    renderBar();

    const select = screen.getByRole('combobox', { name: 'rma_drop_off_filter_label' });
    expect([...select.querySelectorAll('option')].map((o) => [o.value, o.textContent])).toEqual([
      ['all', 'rma_drop_off_filter_all'],
      ['with_driver', 'rma_drop_off_with_driver'],
      ['partial', 'rma_drop_off_filter_partial'],
      ['dropped_off', 'rma_drop_off_all'],
    ]);
  });

  it('reports the drop-off status the admin picks', async () => {
    const onDropOffFilterChange = vi.fn();
    renderBar(undefined, onDropOffFilterChange);

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'rma_drop_off_filter_label' }), 'with_driver');

    expect(onDropOffFilterChange).toHaveBeenCalledWith('with_driver');
  });
});
