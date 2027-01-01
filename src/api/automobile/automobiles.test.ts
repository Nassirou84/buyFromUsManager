import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from '@/utils/axios';
import { deleteAutomobile, getAutomobileErrorCode, getAutomobiles, saveAutomobile } from './automobiles';

vi.mock('@/utils/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const payload = {
  automobileType: 'car' as const,
  brand: 'Toyota',
  model: 'Corolla',
  year: 2020,
  trim: null,
  engineType: null,
  transmissionType: null,
  bodyStyle: null,
  imageUrl: null,
};

describe('automobile api', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists one page, sending only the filters in use', async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: { items: [], total: 0, page: 2, pageSize: 20 } });

    await getAutomobiles({ page: 2, q: 'toyota', type: '' });

    expect(axios.get).toHaveBeenCalledWith('/admin/automobiles', { params: { page: 2, pageSize: 20, q: 'toyota', type: undefined } });
  });

  it('creates with POST, updates with PATCH and deletes by id', async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: { id: 3 } });
    vi.mocked(axios.patch).mockResolvedValue({ data: { id: 3 } });
    vi.mocked(axios.delete).mockResolvedValue({ data: { success: true, unlinkedProducts: 2 } });

    await saveAutomobile({ data: payload });
    await saveAutomobile({ id: 3, data: payload });
    await expect(deleteAutomobile(3)).resolves.toEqual({ success: true, unlinkedProducts: 2 });

    expect(axios.post).toHaveBeenCalledWith('/admin/automobiles', payload);
    expect(axios.patch).toHaveBeenCalledWith('/admin/automobiles/3', payload);
    expect(axios.delete).toHaveBeenCalledWith('/admin/automobiles/3');
  });

  it('reads known error codes only', () => {
    expect(getAutomobileErrorCode({ error: 'automobile_already_exists' })).toBe('automobile_already_exists');
    expect(getAutomobileErrorCode({ error: 'something_else' })).toBeNull();
    expect(getAutomobileErrorCode(null)).toBeNull();
  });
});
