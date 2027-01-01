import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiProductReturn } from '@/api/returns/get-product-returns';
import { mapApiProductReturn } from '../../mapper';
import { ReturnItemsCard } from './ReturnItemsCard';

vi.mock('@/utils/lodash', () => ({
  formatWithCurrency: (value: number) => `${value} XOF`,
}));
vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

const DROPPED_OFF_AT = '2026-12-31T18:42:00+00:00';

// A return a driver collected; the first item was dropped off at the facility with a photo.
const collected: ApiProductReturn = {
  uid: 'R-1',
  status: 'collected',
  refundtype: 'refund',
  email: 'client@test.com',
  createdAt: '2026-12-20T10:00:00+00:00',
  additionalDetails: null,
  returnItems: [
    {
      id: 11,
      quantity: 1,
      reason: 'rr.reason_defective',
      orderItem: { product: { title: 'Blue Kettle' } },
      dropOffPhoto: 'https://cdn.test/drop-11.jpg',
      droppedOffAt: DROPPED_OFF_AT,
    },
    {
      id: 12,
      quantity: 1,
      reason: 'rr.reason_defective',
      orderItem: { product: { title: 'Red Mug' } },
      dropOffPhoto: null,
      droppedOffAt: null,
    },
  ],
  itemsVerification: null,
};

const itemsCardProps = {
  onConditionSelect: vi.fn(),
  onPackagingToggle: vi.fn(),
  onDecide: vi.fn(),
  onPrintSlip: vi.fn(),
  onSendBack: vi.fn(),
};

describe('drop-off at the facility', () => {
  it("shows the driver's drop-off photo and time on the item, opening the full photo in a new tab", () => {
    render(<ReturnItemsCard rma={mapApiProductReturn(collected)} {...itemsCardProps} />);

    const dropOff = screen.getByTestId('return-item-drop-off-11');
    const expectedTime = new Date(DROPPED_OFF_AT).toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
    expect(dropOff).toHaveTextContent(`rma_dropped_off_at:${expectedTime}`);
    expect(screen.getByRole('img', { name: 'rma_drop_off_photo:Blue Kettle' })).toHaveAttribute('src', 'https://cdn.test/drop-11.jpg');
    const link = screen.getByRole('link', { name: 'rma_drop_off_photo:Blue Kettle' });
    expect(link).toHaveAttribute('href', 'https://cdn.test/drop-11.jpg');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('shows nothing about a drop-off on an item the driver has not dropped off', () => {
    render(<ReturnItemsCard rma={mapApiProductReturn(collected)} {...itemsCardProps} />);

    expect(screen.queryByTestId('return-item-drop-off-12')).not.toBeInTheDocument();
  });
});
