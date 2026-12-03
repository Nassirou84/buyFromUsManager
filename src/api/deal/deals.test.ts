import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from '@/utils/axios';
import { addDealProduct, saveDeal, updateDealProduct } from './deals';

vi.mock('@/utils/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

describe('deal api', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates a campaign with POST and changes it with a merge PATCH', async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: { id: 4 } });
    vi.mocked(axios.patch).mockResolvedValue({ data: { id: 4 } });

    await saveDeal({ data: { title: 'Black Friday' } });
    await saveDeal({ id: 4, data: { isActive: false } });

    expect(axios.post).toHaveBeenCalledWith('/admin/deals', { title: 'Black Friday' });
    expect(axios.patch).toHaveBeenCalledWith('/admin/deals/4', { isActive: false }, { headers: { 'Content-Type': 'application/merge-patch+json' } });
  });

  it('adds one product with its percentage and limit, and updates its settings', async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: { products: [{ id: 7 }] } });
    vi.mocked(axios.patch).mockResolvedValue({ data: { products: [{ id: 7 }] } });

    await addDealProduct({ dealId: 4, productId: 7, settings: { discountPercent: 20, quantityLimit: 50 } });
    await updateDealProduct({ dealId: 4, productId: 7, settings: { discountPercent: 30, allowLoss: true } });

    expect(axios.post).toHaveBeenCalledWith('/admin/deals/4/products', { productId: 7, discountPercent: 20, quantityLimit: 50 });
    expect(axios.patch).toHaveBeenCalledWith('/admin/deals/4/products/7', { discountPercent: 30, allowLoss: true });
  });
});
