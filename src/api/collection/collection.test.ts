import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from '@/utils/axios';
import { saveCollection } from './save-collection';
import { addCollectionProduct, removeCollectionProduct } from './collection-products';
import { getCollections } from './get-collections';

vi.mock('@/utils/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

describe('collection api', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates a collection with POST and edits or deactivates it with a merge PATCH', async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: { id: 3 } });
    vi.mocked(axios.patch).mockResolvedValue({ data: { id: 3 } });

    await saveCollection({ data: { title: 'Rentrée', color: '#004AC6' } });
    await saveCollection({ id: 3, data: { isActive: false } });

    expect(axios.post).toHaveBeenCalledWith('/admin/collections', { title: 'Rentrée', color: '#004AC6' });
    expect(axios.patch).toHaveBeenCalledWith('/admin/collections/3', { isActive: false }, {
      headers: { 'Content-Type': 'application/merge-patch+json' },
    });
  });

  it('puts a collection on the homepage or takes it off with a merge PATCH', async () => {
    vi.mocked(axios.patch).mockResolvedValue({ data: { id: 3, displayOnHomePage: true } });

    const saved = await saveCollection({ id: 3, data: { displayOnHomePage: true } });

    expect(saved).toEqual({ id: 3, displayOnHomePage: true });
    expect(axios.patch).toHaveBeenCalledWith('/admin/collections/3', { displayOnHomePage: true }, {
      headers: { 'Content-Type': 'application/merge-patch+json' },
    });
  });

  it('adds and removes one product at a time, and returns the updated list', async () => {
    const products = [{ id: 7, title: 'Robe' }];
    vi.mocked(axios.post).mockResolvedValue({ data: { products } });
    vi.mocked(axios.delete).mockResolvedValue({ data: { products: [] } });

    expect(await addCollectionProduct({ collectionId: 3, productId: 7 })).toEqual(products);
    expect(axios.post).toHaveBeenCalledWith('/admin/collections/3/products', { productId: 7 });
    expect(await removeCollectionProduct({ collectionId: 3, productId: 7 })).toEqual([]);
    expect(axios.delete).toHaveBeenCalledWith('/admin/collections/3/products/7');
  });

  it('reads the collections from a plain array or a Hydra collection', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: [{ id: 1 }] }).mockResolvedValueOnce({ data: { member: [{ id: 2 }] } });

    expect(await getCollections()).toEqual([{ id: 1 }]);
    expect(await getCollections()).toEqual([{ id: 2 }]);
  });
});
