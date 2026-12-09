import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CancellationOptions } from '@/api/user/get-cancellation-options';
import type { CustomerOrder } from './types';
import { OrderDetailsModal } from './OrderDetailsModal';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/api/user/get-order', () => ({ default: () => ({ data: undefined }) }));

const cancel = vi.fn();
const options = vi.fn<() => Promise<CancellationOptions>>();
vi.mock('@/api/user/cancel-order', async () => {
  const { useMutation } = await import('@tanstack/react-query');
  const useCancelOrder = (): unknown => useMutation({ mutationFn: cancel });
  return { default: useCancelOrder };
});
vi.mock('@/api/user/get-cancellation-options', async () => {
  const { useQuery } = await import('@tanstack/react-query');
  const useGetCancellationOptions = (uid: string, enabled: boolean): unknown =>
    useQuery({ queryKey: ['options', uid], queryFn: options, enabled });
  return { default: useGetCancellationOptions };
});

const ORDER: CustomerOrder = {
  id: 'O-1',
  orderNumber: 'O-1',
  date: '',
  time: '',
  store: '',
  items: [],
  totalAmount: 1000,
  taxIncludedPercent: 18,
  deliveryStatus: 'placed',
  paymentMethod: 'card',
};

const paidWith = (gatewayAmount: number, creditAmount: number, resolutions: CancellationOptions['resolutions']): CancellationOptions => ({
  gatewayAmount,
  creditAmount,
  totalAmount: gatewayAmount + creditAmount,
  currency: 'XOF',
  resolutions,
  resolutionRequired: gatewayAmount + creditAmount > 0,
});

const openCancelDialog = async (): Promise<HTMLElement> => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OrderDetailsModal isOpen onClose={vi.fn()} order={ORDER} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'customers_order_cancel' }));
  const dialog = await screen.findByRole('alertdialog');
  await waitFor(() => expect(within(dialog).queryByText('customers_order_cancel_options_loading')).not.toBeInTheDocument());
  return dialog;
};

describe('OrderDetailsModal cancellation', () => {
  beforeEach(() => {
    cancel.mockReset().mockResolvedValue({ message: 'order_cancelled', resolution: null, customerNotified: true });
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.warning).mockClear();
    options.mockReset();
  });

  it('makes the admin choose a refund or store credit for a paid order', async () => {
    options.mockResolvedValue(paidWith(1000, 0, ['refund', 'credit']));
    const dialog = await openCancelDialog();

    const confirm = within(dialog).getByRole('button', { name: 'customers_order_cancel' });
    expect(within(dialog).getByRole('radio', { name: 'customers_order_cancel_resolution_refund' })).not.toBeChecked();
    expect(within(dialog).getByRole('radio', { name: 'customers_order_cancel_resolution_credit' })).not.toBeChecked();
    expect(within(dialog).queryByText('customers_order_cancel_resolution_none')).not.toBeInTheDocument();
    expect(confirm).toBeDisabled();

    fireEvent.click(within(dialog).getByRole('radio', { name: 'customers_order_cancel_resolution_credit' }));
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);

    await waitFor(() => expect(cancel).toHaveBeenCalled());
    expect(cancel.mock.calls[0][0]).toEqual({ uid: 'O-1', resolution: 'credit' });
  });

  it('offers only store credit when nothing was paid by card or mobile money', async () => {
    options.mockResolvedValue(paidWith(0, 1000, ['credit']));
    const dialog = await openCancelDialog();

    expect(within(dialog).getByRole('radio', { name: 'customers_order_cancel_resolution_refund' })).toBeDisabled();
    expect(within(dialog).getByText('customers_order_cancel_resolution_refund_unavailable')).toBeInTheDocument();
  });

  it('cancels an unpaid order without asking', async () => {
    options.mockResolvedValue(paidWith(0, 0, []));
    const dialog = await openCancelDialog();

    expect(within(dialog).queryByRole('radio')).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'customers_order_cancel' }));

    await waitFor(() => expect(cancel).toHaveBeenCalled());
    expect(cancel.mock.calls[0][0]).toEqual({ uid: 'O-1', resolution: undefined });
  });

  it('reports a cancelled order as cancelled even when the customer could not be emailed', async () => {
    options.mockResolvedValue(paidWith(1000, 0, ['refund', 'credit']));
    cancel.mockResolvedValue({ message: 'order_cancelled', resolution: 'refund', customerNotified: false });
    const dialog = await openCancelDialog();

    fireEvent.click(within(dialog).getByRole('radio', { name: 'customers_order_cancel_resolution_refund' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'customers_order_cancel' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('customers_order_cancelled'));
    expect(toast.warning).toHaveBeenCalledWith('customers_order_cancelled_not_notified');
    expect(toast.error).not.toHaveBeenCalled();
  });
});
