import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InventoryEntry } from '@/api/inventory/get-inventory';
import type { SerialNumberLookup } from '@/api/inventory/lookup-serial-number';
import type * as AddInventoryApi from '@/api/inventory/add-inventory';
import { AddInventoryModal } from './AddInventoryModal';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

interface Callbacks<T> {
  onSuccess?: (value: T) => void;
  onError?: (error: unknown) => void;
}

// Each mutation answers through its callbacks with whatever the test put in `next`.
const next: { lookup?: SerialNumberLookup; add?: { ok?: InventoryEntry; error?: unknown }; update?: InventoryEntry } = {};
const lookupMutate = vi.fn((_serial: string, cb: Callbacks<SerialNumberLookup>) => next.lookup && cb.onSuccess?.(next.lookup));
const addMutate = vi.fn((_vars: unknown, cb: Callbacks<InventoryEntry>) =>
  next.add?.error ? cb.onError?.(next.add.error) : next.add?.ok && cb.onSuccess?.(next.add.ok),
);
const updateMutate = vi.fn((_vars: unknown, cb: Callbacks<InventoryEntry>) => next.update && cb.onSuccess?.(next.update));

vi.mock('@/api/inventory/lookup-serial-number', () => ({
  useLookupSerialNumber: () => ({ mutate: lookupMutate, isPending: false }),
}));
vi.mock('@/api/inventory/add-inventory', async (importOriginal) => ({
  ...(await importOriginal<typeof AddInventoryApi>()),
  useAddInventory: () => ({ mutate: addMutate, isPending: false }),
}));
vi.mock('@/api/inventory/update-inventory', () => ({
  useUpdateInventory: () => ({ mutate: updateMutate, isPending: false }),
}));
vi.mock('@/api/product/get-all-products', () => ({
  default: () => ({
    data: { products: [{ id: 7, uid: 'P-7', title: 'Casque Bluetooth', actualPrice: 15000, photos: [] }], totalItems: 1 },
    isLoading: false,
  }),
}));

const speaker = { id: 3, uid: 'P-3', title: 'Enceinte portable', slug: 'enceinte', coverImage: null, actualPrice: 25000 };
const entry: InventoryEntry = {
  id: 41,
  quantity: 2,
  serialNumber: 'SN-1',
  isAvailable: true,
  canBeResold: true,
  createdAt: '2026-12-01T10:00:00+00:00',
  updatedAt: null,
  product: speaker,
  source: { type: 'stock', returnUid: null, orderUid: null, itemCondition: null, returnedQuantity: null, addedBy: { fullName: 'Awa Admin', email: 'a@x.com' } },
};

const renderModal = (): void => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AddInventoryModal open onClose={vi.fn()} />
    </QueryClientProvider>,
  );
};

const scan = (serial: string): void => {
  const field = screen.getByPlaceholderText('inventory_serial_placeholder');
  fireEvent.change(field, { target: { value: serial } });
  // Handheld scanners type the code and press Enter.
  fireEvent.keyDown(field, { key: 'Enter' });
};

describe('AddInventoryModal', () => {
  beforeEach(() => {
    delete next.lookup;
    delete next.add;
    delete next.update;
    lookupMutate.mockClear();
    addMutate.mockClear();
    updateMutate.mockClear();
  });

  it('a serial number already in stock opens the product with its quantity to update', () => {
    next.lookup = { serialNumber: 'SN-1', match: 'inventory', product: speaker, inventory: entry, orderUid: null };
    next.update = { ...entry, quantity: 5 };
    renderModal();

    scan(' SN-1 ');
    expect(lookupMutate).toHaveBeenCalledWith('SN-1', expect.anything());

    const prompt = screen.getByRole('dialog', { name: 'inventory_prompt_update_title' });
    expect(within(prompt).getByText('Enceinte portable')).toBeInTheDocument();
    expect(within(prompt).getByText('inventory_serial_in_stock')).toBeInTheDocument();
    expect(within(prompt).getByText('inventory_source_added_by:Awa Admin')).toBeInTheDocument();
    const quantity = within(prompt).getByLabelText('inventory_quantity');
    expect(quantity).toHaveValue(2);

    fireEvent.change(quantity, { target: { value: '5' } });
    expect(within(prompt).getByText('+3')).toBeInTheDocument();
    fireEvent.click(within(prompt).getByRole('button', { name: 'inventory_update_btn' }));

    expect(updateMutate).toHaveBeenCalledWith({ id: 41, quantity: 5, isAvailable: true, canBeResold: true }, expect.anything());
    expect(addMutate).not.toHaveBeenCalled();
  });

  it('a serial number of a sold unit opens its product to add back with the serial', () => {
    next.lookup = { serialNumber: 'SN-SOLD', match: 'order_item', product: speaker, inventory: null, orderUid: 'O-9' };
    next.add = { ok: { ...entry, id: 50, serialNumber: 'SN-SOLD', quantity: 1 } };
    renderModal();

    scan('SN-SOLD');

    const prompt = screen.getByRole('dialog', { name: 'inventory_prompt_add_title' });
    expect(within(prompt).getByText('inventory_serial_sold:O-9')).toBeInTheDocument();
    expect(within(prompt).getByText('Enceinte portable')).toBeInTheDocument();
    fireEvent.click(within(prompt).getByRole('button', { name: 'inventory_add_btn' }));

    expect(addMutate).toHaveBeenCalledWith(
      { productId: 3, serialNumber: 'SN-SOLD', quantity: 1, isAvailable: true, canBeResold: true },
      expect.anything(),
    );
  });

  it('an unknown serial number is added with the product picked from the search', () => {
    next.lookup = { serialNumber: 'SN-NEW', match: null, product: null, inventory: null, orderUid: null };
    next.add = { ok: { ...entry, id: 51 } };
    renderModal();

    const addButton = screen.getByRole('button', { name: 'inventory_add_btn' });
    expect(addButton).toBeDisabled();

    scan('SN-NEW');
    expect(screen.getByText('inventory_serial_no_match:SN-NEW')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'inventory_prompt_add_title' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Casque Bluetooth/ }));
    fireEvent.change(screen.getByLabelText('inventory_quantity'), { target: { value: '3' } });
    fireEvent.click(addButton);

    expect(addMutate).toHaveBeenCalledWith(
      { productId: 7, quantity: 3, serialNumber: 'SN-NEW', isAvailable: true, canBeResold: true },
      expect.anything(),
    );
  });

  it('adding a serial number that is already in stock switches to updating that entry', () => {
    next.add = { error: { error: 'serial_number_exists', inventory: entry } };
    renderModal();

    fireEvent.change(screen.getByPlaceholderText('inventory_serial_placeholder'), { target: { value: 'SN-1' } });
    fireEvent.click(screen.getByRole('button', { name: /Casque Bluetooth/ }));
    fireEvent.click(screen.getByRole('button', { name: 'inventory_add_btn' }));

    const prompt = screen.getByRole('dialog', { name: 'inventory_prompt_update_title' });
    expect(within(prompt).getByLabelText('inventory_quantity')).toHaveValue(2);
  });

  it('needs a quantity of at least 1', () => {
    renderModal();
    fireEvent.click(screen.getByRole('button', { name: /Casque Bluetooth/ }));
    fireEvent.change(screen.getByLabelText('inventory_quantity'), { target: { value: '0' } });

    expect(screen.getByText('inventory_quantity_min_one')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'inventory_add_btn' })).toBeDisabled();
  });
});
