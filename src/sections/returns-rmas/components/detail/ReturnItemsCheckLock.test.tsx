import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiProductReturn } from '@/api/returns/get-product-returns';
import { mapApiProductReturn } from '../../mapper';
import { ReturnItemsCard } from './ReturnItemsCard';
import { ReturnLedgerCard } from './ReturnLedgerCard';

vi.mock('@/utils/lodash', () => ({
  formatWithCurrency: (value: number) => `${value} XOF`,
}));
vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

// A return a driver already brought back, with one decided item.
const driverCollected = (overrides: Partial<ApiProductReturn> = {}): ApiProductReturn => ({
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
      decision: 'approved',
      orderItem: { productSerialNumber: 'SN-1', product: { title: 'Phone' } },
    },
  ],
  itemsVerification: null,
  ...overrides,
});

const itemsCardProps = {
  onConditionSelect: vi.fn(),
  onPackagingToggle: vi.fn(),
  onDecide: vi.fn(),
  onPrintSlip: vi.fn(),
  onSendBack: vi.fn(),
};

describe('items check before inspection', () => {
  it('locks the inspection of a driver-collected return until its items are verified', () => {
    const onVerifyItems = vi.fn();
    render(<ReturnItemsCard rma={mapApiProductReturn(driverCollected())} {...itemsCardProps} onVerifyItems={onVerifyItems} />);

    expect(screen.getByRole('note')).toHaveTextContent('rma_inspection_needs_items_check');
    // The condition grades (toggle buttons) can't be picked yet.
    const grades = screen.getAllByRole('button', { pressed: false });
    expect(grades.length).toBeGreaterThan(0);
    grades.forEach((grade) => expect(grade).toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'rma_verify_items_btn' }));
    expect(onVerifyItems).toHaveBeenCalledTimes(1);
  });

  it('unlocks the inspection once the items are verified', () => {
    render(<ReturnItemsCard rma={mapApiProductReturn(driverCollected({ itemsVerification: { verifiedAt: '2026-12-22T09:00:00+00:00', verifiedByName: 'Awa' } }))} {...itemsCardProps} />);

    expect(screen.queryByText('rma_inspection_needs_items_check')).not.toBeInTheDocument();
    screen.getAllByRole('button', { pressed: false }).forEach((grade) => expect(grade).toBeEnabled());
  });

  it('shows "item match" ticked for an item whose serial matched during the check', () => {
    const verified = driverCollected({ itemsVerification: { verifiedAt: '2026-12-22T09:00:00+00:00', verifiedByName: 'Awa' } });
    verified.returnItems = verified.returnItems?.map((item) => ({ ...item, itemControls: ['item_match'] }));
    const rma = mapApiProductReturn(verified);
    render(<ReturnItemsCard rma={rma} {...itemsCardProps} />);

    expect(rma.lines[0]?.packagingCheck.itemMatch).toBe(true);
    expect(screen.getByText('rma_item_match_confirmed')).toBeInTheDocument();
  });

  it("can't close the case before the items are verified", () => {
    const { rerender } = render(<ReturnLedgerCard rma={mapApiProductReturn(driverCollected())} onSaveNote={vi.fn()} onComplete={vi.fn()} />);
    expect(screen.getByText('rma_complete_requires_items_check')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /rma_complete_close_btn/ })).toBeDisabled();

    rerender(
      <ReturnLedgerCard
        rma={mapApiProductReturn(driverCollected({ itemsVerification: { verifiedAt: '2026-12-22T09:00:00+00:00', verifiedByName: 'Awa' } }))}
        onSaveNote={vi.fn()}
        onComplete={vi.fn()}
      />,
    );
    expect(screen.queryByText('rma_complete_requires_items_check')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /rma_complete_close_btn/ })).toBeEnabled();
  });
});
