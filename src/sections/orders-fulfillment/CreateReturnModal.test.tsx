import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReturnEligibility } from '@/api/order/get-return-eligibility';
import type { CreateAdminReturnVars } from '@/api/order/create-admin-return';
import { CreateReturnModal } from './CreateReturnModal';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const mutate = vi.fn<(vars: CreateAdminReturnVars, options: unknown) => void>();
vi.mock('@/api/order/create-admin-return', () => ({
  useCreateAdminReturn: () => ({ mutate, isPending: false }),
  getCreateAdminReturnErrorCode: () => null,
}));

const eligibility: ReturnEligibility = {
  eligible: true,
  reason: null,
  email: 'client@test.com',
  deliveredAt: '2026-12-22T10:00:00+00:00',
  returnWindowEndsAt: '2026-12-27T10:00:00+00:00',
  acceptStoreCredit: false,
  items: [
    { id: 11, title: 'Phone', image: '', variant: 'Black', quantity: 2, returnedQuantity: 0, availableQuantity: 2 },
    { id: 12, title: 'Case', image: '', variant: '', quantity: 1, returnedQuantity: 1, availableQuantity: 0 },
  ],
};

const renderModal = (): void => {
  render(<CreateReturnModal isOpen onClose={vi.fn()} orderUid="O-123" eligibility={eligibility} />);
};
const submit = (): void => {
  fireEvent.click(screen.getByRole('button', { name: /admin_return_submit/ }));
};

describe('CreateReturnModal', () => {
  beforeEach(() => mutate.mockReset());

  it('pre-fills the order number and email', () => {
    renderModal();

    expect(screen.getByLabelText('admin_return_order_label')).toHaveValue('O-123');
    expect(screen.getByLabelText('admin_return_order_label')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('admin_return_email_label')).toHaveValue('client@test.com');
  });

  it('only offers what is left to return, and no store credit on a guest order', () => {
    renderModal();

    expect(screen.getByRole('checkbox', { name: 'Case' })).toBeDisabled();
    expect(screen.getByText(/admin_return_item_already_returned/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /rma_refund_type_credit/ })).toBeDisabled();
  });

  it('asks for the same details as the storefront before sending', () => {
    renderModal();

    submit();
    expect(screen.getByText('admin_return_err_items')).toBeInTheDocument();
    expect(screen.getByText('admin_return_err_resolution')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Phone' }));
    submit();
    expect(screen.getByText('admin_return_err_item_reason')).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('admin_return_qty_label'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('admin_return_reason_label'), { target: { value: 'rr.reason_defective' } });
    fireEvent.click(screen.getByRole('radio', { name: /rma_refund_type_refund/ }));
    fireEvent.change(screen.getByLabelText('admin_return_message_label'), { target: { value: '  Screen cracked  ' } });
    submit();

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate.mock.calls[0][0]).toEqual({
      orderUid: 'O-123',
      email: 'client@test.com',
      resolution: 'refund',
      message: 'Screen cracked',
      items: [{ itemId: 11, quantity: 2, reason: 'rr.reason_defective' }],
    });
  });
});
