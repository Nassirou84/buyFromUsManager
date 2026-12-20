import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { GoodwillCreditButton } from './GoodwillCreditButton';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/utils/lodash', () => ({ formatWithCurrency: (n: number) => `${n} XOF` }));

interface Callbacks {
  onSuccess?: (value: { amount: number; balance: number; createdAt: string }) => void;
  onError?: (error: unknown) => void;
}
const next: { error?: unknown } = {};
const mutate = vi.fn((vars: { amount: number }, cb: Callbacks) =>
  next.error ? cb.onError?.(next.error) : cb.onSuccess?.({ amount: vars.amount, balance: 1000 + vars.amount, createdAt: '' }),
);
vi.mock('@/api/user/give-goodwill-credit', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useGiveGoodwillCredit: () => ({ mutate, isPending: false }),
}));

const renderButton = (): void => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GoodwillCreditButton customerId="42" customerName="Awa" creditBalance={1000} />
    </QueryClientProvider>,
  );
};

describe('GoodwillCreditButton', () => {
  beforeEach(() => {
    delete next.error;
    mutate.mockClear();
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
  });

  it('offers only the four amounts and sends the one picked', () => {
    renderButton();
    expect(screen.getByText('1000 XOF')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'customers_goodwill_button' }));
    const options = screen.getAllByRole('radio');
    expect(options.map((o) => o.textContent)).toEqual(['2500 XOF', '5000 XOF', '7500 XOF', '10000 XOF']);

    const confirm = screen.getByRole('button', { name: 'customers_goodwill_confirm' });
    expect(confirm).toBeDisabled();

    fireEvent.click(screen.getByRole('radio', { name: '7500 XOF' }));
    expect(screen.getByText('customers_goodwill_summary:7500 XOF|8500 XOF')).toBeInTheDocument();
    fireEvent.click(confirm);

    expect(mutate).toHaveBeenCalledWith({ customerId: '42', amount: 7500 }, expect.anything());
    expect(toast.success).toHaveBeenCalledWith('customers_goodwill_success:7500 XOF|Awa');
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });

  it('keeps the dialog open and explains a double submit', () => {
    next.error = { error: 'recent_goodwill_credit' };
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: 'customers_goodwill_button' }));
    fireEvent.click(screen.getByRole('radio', { name: '2500 XOF' }));
    fireEvent.click(screen.getByRole('button', { name: 'customers_goodwill_confirm' }));

    expect(toast.error).toHaveBeenCalledWith('customers_goodwill_error_recent');
    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
  });
});
