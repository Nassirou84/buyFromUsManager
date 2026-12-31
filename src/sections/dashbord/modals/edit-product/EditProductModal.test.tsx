import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { useGetCategories } from '@/api/categories/get-all-categories';
import generateProductContent from '@/api/product/generate-product-content';
import { generateProductImage } from '@/api/product/generate-image';
import type { Product } from '@/types/product';
import { EditProductModal } from './EditProductModal';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, opts?: { count?: number; n?: number }) =>
      opts?.n !== undefined ? `${key}:${opts.n}` : opts?.count !== undefined ? `${key}:${opts.count}` : key,
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
const updateProduct = vi.fn();
vi.mock('@/api/product/edit-product', () => ({ useEditProduct: () => ({ mutateAsync: updateProduct, isPending: false }) }));
vi.mock('@/api/categories/get-all-categories', () => ({ useGetCategories: vi.fn() }));
vi.mock('@/api/product/generate-product-content', () => ({ default: vi.fn() }));
vi.mock('@/api/product/generate-image', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  generateProductImage: vi.fn(),
}));

// 1x1 PNG
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const COVER = 'https://cdn/cover.jpg';
const SIDE = 'https://cdn/side.jpg';

const PRODUCT = {
  id: 7,
  uid: 'p7',
  title: 'Wireless speaker',
  brand: 'Sony',
  description: 'A speaker',
  usdPrice: 20,
  fullPrice: 40,
  details: [{ name: 'Color', value: 'Black' }],
  features: ['Loud'],
  currentSupplierLink: 'https://www.amazon.com/dp/B0TEST1234',
  photos: [{ url: SIDE }, { url: COVER, isCover: true }],
  variants: [{ id: 41, title: 'Black', price: 40, image: 'https://cdn/black.jpg' }],
} as unknown as Product;

describe('EditProductModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGetCategories).mockReturnValue({ data: [] } as never);
    let blobs = 0;
    URL.createObjectURL = vi.fn(() => `blob:generated-${++blobs}`);
    URL.revokeObjectURL = vi.fn();
  });

  const photoUrls = (): string[] =>
    screen.getAllByRole('img', { name: /^Wireless speaker \d+$/ }).map((img) => img.getAttribute('src') ?? '');

  it('opens the image helper from the Helper button, like on the add-product page', () => {
    render(<EditProductModal product={PRODUCT} onClose={vi.fn()} />);

    fireEvent.keyDown(screen.getByRole('button', { name: 'helper' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'helper_image_generation_ai' }));

    expect(screen.getByRole('dialog', { name: 'image_gen_title' })).toBeInTheDocument();
    // It starts from the product's cover photo.
    expect(screen.getByRole('radio', { name: 'image_gen_source_n:1' })).toHaveAttribute('aria-checked', 'true');
  });

  it('puts the polished photo in place of the cover, adds the showcase shot, and saves them', async () => {
    vi.mocked(generateProductImage).mockResolvedValue({ image: { mimeType: 'image/png', data: PNG }, text: null });
    const onClose = vi.fn();
    render(<EditProductModal product={PRODUCT} onClose={onClose} />);
    expect(photoUrls()).toEqual([COVER, SIDE]);

    fireEvent.keyDown(screen.getByRole('button', { name: 'helper' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'helper_image_generation_ai' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /image_gen_polish_main/ }));
    fireEvent.click(screen.getByRole('radio', { name: '1' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:2' }));
    });

    expect(vi.mocked(generateProductImage).mock.calls[0][0]).toMatchObject({ mode: 'polish', source: { url: COVER }, title: 'Wireless speaker' });
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_add_selected:2' }));

    // The edit modal stays open, with the polished cover first, the other photo, then the showcase shot.
    expect(onClose).not.toHaveBeenCalled();
    expect(photoUrls()).toEqual(['blob:generated-1', SIDE, 'blob:generated-2']);

    fireEvent.submit(screen.getByRole('button', { name: 'next' }).closest('form') as HTMLElement);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'save_changes' }));
    });

    expect(toast.error).not.toHaveBeenCalled();
    // New images are read into data URIs before the request goes out.
    await waitFor(() => expect(updateProduct).toHaveBeenCalledTimes(1));
    const [request] = updateProduct.mock.calls[0] as [{ productUid: string; data: { images: Array<{ url: string }> } }];
    const { images } = request.data;
    // The polished photo is the cover (first); the old cover is gone.
    expect(images.map((img) => img.url)).toEqual([
      expect.stringMatching(/^data:image\/png;base64,/),
      SIDE,
      expect.stringMatching(/^data:image\/png;base64,/),
    ]);
    expect(request.productUid).toBe('p7');
  });

  it('rewrites the content in French with the AI, from what the form holds', async () => {
    vi.mocked(generateProductContent).mockResolvedValue({
      title: 'Enceinte sans fil',
      description: 'Une enceinte',
      details: [{ type: 'Couleur', value: 'Noir' }],
      features: ['Puissante'],
      variants: [{ title: 'Noir', sourceIndex: 0 }],
    });
    render(<EditProductModal product={PRODUCT} onClose={vi.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /generate_and_translate_with_ai/ }));
    });

    expect(generateProductContent).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Wireless speaker', brand: 'Sony', details: [{ type: 'Color', value: 'Black' }] }),
    );
    expect(screen.getByDisplayValue('Enceinte sans fil')).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('productContentGeneratedSuccessfully');
  });

  it('keeps the product as it was when the AI fails', async () => {
    vi.mocked(generateProductContent).mockRejectedValue({ error: 'down' });
    render(<EditProductModal product={PRODUCT} onClose={vi.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /generate_and_translate_with_ai/ }));
    });

    expect(toast.error).toHaveBeenCalledWith('productContentGenerationFailed');
    expect(screen.getByDisplayValue('Wireless speaker')).toBeInTheDocument();
  });
});
