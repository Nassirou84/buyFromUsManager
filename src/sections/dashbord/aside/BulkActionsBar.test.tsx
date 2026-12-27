import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BulkActionsBar } from './BulkActionsBar';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));

const renderBar = (selectedCount: number, onManageRelations = vi.fn()): void => {
  render(
    <BulkActionsBar
      selectedCount={selectedCount}
      onClearSelection={vi.fn()}
      onDelist={vi.fn()}
      onRelist={vi.fn()}
      onEditProduct={vi.fn()}
      onManageRelations={onManageRelations}
    />,
  );
};

describe('BulkActionsBar', () => {
  it('offers to manage relations when exactly one product is selected', () => {
    const onManageRelations = vi.fn();
    renderBar(1, onManageRelations);

    fireEvent.click(screen.getByRole('button', { name: 'manage_relations' }));

    expect(onManageRelations).toHaveBeenCalledTimes(1);
  });

  it('hides relation management when several products are selected', () => {
    renderBar(3);

    expect(screen.queryByRole('button', { name: 'manage_relations' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'edit_product' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'relist' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'delist' })).toBeInTheDocument();
  });

  it('no longer offers force re-scrape or apply markup', () => {
    renderBar(2);

    expect(screen.queryByRole('button', { name: 'force_rescrape_now' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'apply_margin' })).not.toBeInTheDocument();
  });

  it('renders nothing without a selection', () => {
    renderBar(0);

    expect(screen.queryByRole('button', { name: 'manage_relations' })).not.toBeInTheDocument();
  });
});
