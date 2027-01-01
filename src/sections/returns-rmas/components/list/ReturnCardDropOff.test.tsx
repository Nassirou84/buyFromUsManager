import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiProductReturn, ApiProductReturnItem } from '@/api/returns/get-product-returns';
import { mapApiProductReturn } from '../../mapper';
import { ReturnCard } from './ReturnCard';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

const item = (id: number, droppedOff: boolean): ApiProductReturnItem => ({
  id,
  quantity: 1,
  reason: 'rr.reason_defective',
  orderItem: { product: { title: `Item ${id}` } },
  dropOffPhoto: droppedOff ? `https://cdn.test/drop-${id}.jpg` : null,
  droppedOffAt: droppedOff ? '2026-12-31T18:42:00+00:00' : null,
});

// A return a driver collected, with its items in the given drop-off states.
const collected = (items: ApiProductReturnItem[], overrides: Partial<ApiProductReturn> = {}): ApiProductReturn => ({
  uid: 'R-1',
  status: 'collected',
  refundtype: 'refund',
  email: 'client@test.com',
  createdAt: '2026-12-20T10:00:00+00:00',
  additionalDetails: null,
  returnItems: items,
  itemsVerification: null,
  ...overrides,
});

const renderCard = (api: ApiProductReturn): void => {
  render(<ReturnCard item={mapApiProductReturn(api)} onOpen={vi.fn()} />);
};

describe('drop-off status in the returns list', () => {
  it('says the items are dropped off at the facility once every one of them is', () => {
    renderCard(collected([item(1, true), item(2, true)]));
    expect(screen.getByTestId('return-drop-off-status')).toHaveTextContent('rma_drop_off_all');
  });

  it('says how many items are dropped off when only some are', () => {
    renderCard(collected([item(1, true), item(2, false)]));
    expect(screen.getByTestId('return-drop-off-status')).toHaveTextContent('rma_drop_off_partial:1|2');
  });

  it('flags a driver-collected return whose items are still with the driver', () => {
    renderCard(collected([item(1, false)]));
    expect(screen.getByTestId('return-drop-off-status')).toHaveTextContent('rma_drop_off_with_driver');
  });

  it('says nothing about a drop-off once an admin checked the items, or for a return collected at the facility', () => {
    const { unmount } = render(
      <ReturnCard
        item={mapApiProductReturn(collected([item(1, false)], { itemsVerification: { verifiedAt: '2026-12-31T19:00:00+00:00', verifiedByName: 'Admin' } }))}
        onOpen={vi.fn()}
      />,
    );
    expect(screen.queryByTestId('return-drop-off-status')).not.toBeInTheDocument();
    unmount();

    renderCard(collected([item(1, false)], { facilityCollection: { collectedAt: '2026-12-31T09:00:00+00:00', collectedByName: 'Admin' } }));
    expect(screen.queryByTestId('return-drop-off-status')).not.toBeInTheDocument();
  });

  it('says nothing about a drop-off before the pickup', () => {
    renderCard(collected([item(1, false)], { status: 'initiated' }));
    expect(screen.queryByTestId('return-drop-off-status')).not.toBeInTheDocument();
  });
});
