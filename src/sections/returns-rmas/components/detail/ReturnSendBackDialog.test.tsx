import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { type RmaLine } from '../../types';
import { ReturnSendBackDialog } from './ReturnSendBackDialog';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string) => key }),
}));
vi.mock('@/api/user/get-drivers', () => ({
  default: () => ({
    data: { drivers: [{ id: 12, firstName: 'Awa', lastName: 'Diallo', allPendingDeliveries: 2 }] },
    isLoading: false,
  }),
}));

const line = { itemId: 5, title: 'Blue jacket' } as RmaLine;

const confirmButton = (): HTMLElement => screen.getByRole('button', { name: /rma_send_back_confirm/ });
const dateInput = (): HTMLElement => screen.getByLabelText('rma_send_back_date_label');

describe('ReturnSendBackDialog', () => {
  it('needs a driver and a date before it can be confirmed', () => {
    const onConfirm = vi.fn<(driverId: number, redeliveryDate: string) => void>();
    render(<ReturnSendBackDialog line={line} onOpenChange={vi.fn()} onConfirm={onConfirm} />);

    expect(confirmButton()).toBeDisabled();

    fireEvent.click(screen.getByRole('radio', { name: /Awa Diallo/ }));
    expect(confirmButton()).toBeDisabled();

    fireEvent.change(dateInput(), { target: { value: '2027-01-04' } });
    expect(confirmButton()).toBeEnabled();

    fireEvent.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledWith(12, '2027-01-04');
  });

  it('locks the date while the request runs', () => {
    render(<ReturnSendBackDialog line={line} isSending onOpenChange={vi.fn()} onConfirm={vi.fn()} />);

    expect(dateInput()).toBeDisabled();
  });
});
