import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { type RmaRefund } from '../../types';
import { ReturnReconcileDialog } from './ReturnReconcileDialog';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string) => key }),
}));
vi.mock('@/utils/lodash', () => ({
  formatWithCurrency: (value: number) => `${value} XOF`,
}));

const refund = { id: 7, reference: 'RF-X-1', amount: 57285, status: 'needs_attention' } as RmaRefund;

const confirmButton = (): HTMLElement => screen.getByRole('button', { name: /rma_reconcile_dialog_confirm/ });

describe('ReturnReconcileDialog', () => {
  it('needs a resolution and a note before it can be confirmed', () => {
    const onConfirm = vi.fn();
    render(<ReturnReconcileDialog refund={refund} onOpenChange={vi.fn()} onConfirm={onConfirm} />);

    expect(confirmButton()).toBeDisabled();

    fireEvent.click(screen.getByRole('radio', { name: /^rma_reconcile_option_failed/ }));
    expect(confirmButton()).toBeDisabled();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
    expect(confirmButton()).toBeDisabled();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Not on the Paystack dashboard  ' } });
    expect(confirmButton()).toBeEnabled();

    fireEvent.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledWith('failed', 'Not on the Paystack dashboard');
  });

  it('locks the form while the request runs', () => {
    render(<ReturnReconcileDialog refund={refund} isReconciling onOpenChange={vi.fn()} onConfirm={vi.fn()} />);

    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByRole('radio', { name: /^rma_reconcile_option_processed/ })).toBeDisabled();
    expect(confirmButton()).toBeDisabled();
  });

  it('is closed when there is no refund to resolve', () => {
    render(<ReturnReconcileDialog refund={null} onOpenChange={vi.fn()} onConfirm={vi.fn()} />);

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
