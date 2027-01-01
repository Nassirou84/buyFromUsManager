import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CollectAtFacilityItem } from '@/api/returns/collect-at-facility';
import { type RmaLine } from '../../types';
import { ReturnCollectItemsDialog } from './ReturnCollectItemsDialog';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

const line = (overrides: Partial<RmaLine>): RmaLine =>
  ({ title: 'Item', productImage: '', variantImage: '', variantLabel: '', quantity: 1, orderSerialNumber: '', ...overrides }) as RmaLine;

const lines = [
  line({ itemId: 1, title: 'Phone', orderSerialNumber: 'SN-ABC-123' }),
  line({ itemId: 2, title: 'Case' }),
];

const confirmButton = (): HTMLElement => screen.getByRole('button', { name: /rma_collect_items_confirm/ });

describe('ReturnCollectItemsDialog', () => {
  it('only confirms once every serial number matches and every other item is ticked', () => {
    const onConfirm = vi.fn<(items: CollectAtFacilityItem[]) => void>();
    render(<ReturnCollectItemsDialog isOpen lines={lines} onOpenChange={vi.fn()} onConfirm={onConfirm} />);

    expect(confirmButton()).toBeDisabled();
    // The expected number isn't given away.
    expect(screen.queryByText('SN-ABC-123')).not.toBeInTheDocument();

    const serial = screen.getByLabelText('rma_collect_items_serial_label');
    fireEvent.change(serial, { target: { value: 'SN-ABC-124' } });
    expect(screen.getByText('rma_collect_items_serial_mismatch')).toBeInTheDocument();
    expect(serial).toHaveAttribute('aria-invalid', 'true');

    // Case and surrounding spaces don't matter, as on the backend.
    fireEvent.change(serial, { target: { value: ' sn-abc-123 ' } });
    expect(screen.getByText('rma_collect_items_serial_ok')).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox', { name: 'rma_collect_items_no_serial' }));
    expect(confirmButton()).toBeEnabled();

    fireEvent.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledWith([
      { id: 1, serialNumber: 'sn-abc-123' },
      { id: 2, received: true },
    ]);
  });

  it('locks the form while the request runs', () => {
    render(<ReturnCollectItemsDialog isOpen lines={lines} isCollecting onOpenChange={vi.fn()} onConfirm={vi.fn()} />);

    expect(screen.getByLabelText('rma_collect_items_serial_label')).toBeDisabled();
    expect(confirmButton()).toBeDisabled();
  });
  it('warns that a scheduled driver pickup will be cancelled', () => {
    const { rerender } = render(<ReturnCollectItemsDialog isOpen lines={lines} onOpenChange={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.queryByText('rma_collect_items_pickup_cancelled_note')).not.toBeInTheDocument();

    rerender(<ReturnCollectItemsDialog isOpen lines={lines} hasPendingPickup onOpenChange={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByRole('note')).toHaveTextContent('rma_collect_items_pickup_cancelled_note');
  });

  it('uses the verify wording for a return a driver brought back', () => {
    render(<ReturnCollectItemsDialog isOpen mode="verify" lines={lines} onOpenChange={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByText('rma_verify_items_title')).toBeInTheDocument();
    expect(screen.getByText('rma_verify_items_message')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /rma_verify_items_confirm/ })).toBeDisabled();
    expect(screen.queryByText('rma_collect_items_title')).not.toBeInTheDocument();
  });

  it('moves to the next item after a scan and confirms once every serial matches', () => {
    const onConfirm = vi.fn<(items: CollectAtFacilityItem[]) => void>();
    render(
      <ReturnCollectItemsDialog
        isOpen
        mode="verify"
        lines={[line({ itemId: 1, title: 'Phone', orderSerialNumber: 'SN-1' }), line({ itemId: 2, title: 'Laptop', orderSerialNumber: 'SN-2' })]}
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    );
    const [first, second] = screen.getAllByLabelText('rma_collect_items_serial_label');
    expect(first).toHaveFocus();

    // A wrong scan keeps the focus on the same field.
    fireEvent.change(first, { target: { value: 'SN-9' } });
    fireEvent.keyDown(first, { key: 'Enter' });
    expect(first).toHaveFocus();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.change(first, { target: { value: 'SN-1' } });
    fireEvent.keyDown(first, { key: 'Enter' });
    expect(second).toHaveFocus();

    fireEvent.change(second, { target: { value: 'sn-2' } });
    fireEvent.keyDown(second, { key: 'Enter' });
    expect(onConfirm).toHaveBeenCalledWith([
      { id: 1, serialNumber: 'SN-1' },
      { id: 2, serialNumber: 'sn-2' },
    ]);
  });
});
