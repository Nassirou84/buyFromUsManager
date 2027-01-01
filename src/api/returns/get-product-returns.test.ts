import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from '@/utils/axios';
import { getProductReturns } from './get-product-returns';

vi.mock('@/utils/axios', () => ({ default: { get: vi.fn() } }));

describe('getProductReturns', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(axios.get).mockResolvedValue({ data: { member: [], totalItems: 0 } });
  });

  it('sends the drop-off filter as dropOff', async () => {
    await getProductReturns(1, undefined, undefined, undefined, 'with_driver');

    expect(axios.get).toHaveBeenCalledWith('/product_returns', { params: { page: 1, dropOff: 'with_driver' } });
  });

  it('leaves dropOff out when no drop-off filter is set', async () => {
    await getProductReturns(2, ['collected']);

    expect(axios.get).toHaveBeenCalledWith('/product_returns', { params: { page: 2, status: ['collected'] } });
  });
});
