import { act, renderHook, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateProductImage } from '@/api/product/generate-image';
import { type AutoPolishUploads, useAutoPolishUploads } from './use-auto-polish';
import { useProductForm } from './use-product-form';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/product/generate-image', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  generateProductImage: vi.fn(),
}));

const PNG = { mimeType: 'image/png', data: btoa('polished') };
const upload = (name: string): File => new File(['raw'], name, { type: 'image/jpeg' });

let blobCount = 0;

const setup = (): { result: { current: { form: ReturnType<typeof useProductForm>; polish: AutoPolishUploads } } } =>
  renderHook(() => {
    const form = useProductForm();
    return { form, polish: useAutoPolishUploads(form.setField) };
  });

describe('useAutoPolishUploads', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    blobCount = 0;
    URL.createObjectURL = vi.fn(() => `blob:polished-${++blobCount}`);
    URL.revokeObjectURL = vi.fn();
    vi.mocked(generateProductImage).mockResolvedValue({ image: PNG, text: null });
  });

  it('replaces an uploaded product photo with its polished version', async () => {
    const { result } = setup();
    const raw = { url: 'blob:raw-1', file: upload('shirt.jpg') };
    act(() => {
      result.current.form.setField('images', [{ url: 'https://cdn/scraped.jpg' }, raw]);
      result.current.polish.polishProductUploads([raw], 'Shirt');
    });
    expect(result.current.polish.polishingImageUrls).toEqual(['blob:raw-1']);

    await waitFor(() => expect(result.current.polish.isPolishing).toBe(false));

    const [scraped, polished] = result.current.form.values.images;
    expect(scraped).toEqual({ url: 'https://cdn/scraped.jpg' });
    expect(polished.url).toBe('blob:polished-1');
    expect(polished.file?.name).toBe('shirt.png');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:raw-1');
    expect(generateProductImage).toHaveBeenCalledWith({ mode: 'polish', source: { file: raw.file }, title: 'Shirt' });
    expect(toast.success).toHaveBeenCalledWith('product_images_polished');
  });

  it('does not bring back a photo removed while it was being polished', async () => {
    const { result } = setup();
    const raw = { url: 'blob:raw-1', file: upload('a.jpg') };
    act(() => {
      result.current.form.setField('images', [raw]);
      result.current.polish.polishProductUploads([raw], '');
      result.current.form.setField('images', []);
    });

    await waitFor(() => expect(result.current.polish.isPolishing).toBe(false));
    expect(result.current.form.values.images).toEqual([]);
  });

  it('polishes an uploaded variant image unless it was replaced meanwhile', async () => {
    const { result } = setup();
    const first = upload('red.jpg');
    const second = upload('red-2.jpg');
    act(() => {
      result.current.form.setField('variants', [
        { id: 'v1', title: 'Red', price: 10, image: 'blob:raw-red', imageFile: first },
        { id: 'v2', title: 'Blue', price: 10, image: 'blob:raw-blue', imageFile: second },
      ]);
      result.current.polish.polishVariantUpload('v1', first, 'Shirt - Red');
      // v2 is replaced by another upload before its polish comes back.
      result.current.polish.polishVariantUpload('v2', upload('old-blue.jpg'), 'Shirt - Blue');
    });
    expect(result.current.polish.polishingVariantIds).toEqual(['v1', 'v2']);

    await waitFor(() => expect(result.current.polish.isPolishing).toBe(false));
    const [red, blue] = result.current.form.values.variants;
    expect(red.image).toMatch(/^blob:polished-/);
    expect(red.imageFile?.type).toBe('image/png');
    expect(blue.image).toBe('blob:raw-blue');
    expect(blue.imageFile).toBe(second);
  });

  it('keeps the original upload when polishing fails', async () => {
    vi.mocked(generateProductImage).mockRejectedValue(new Error('422'));
    const { result } = setup();
    const raw = { url: 'blob:raw-1', file: upload('a.jpg') };
    act(() => {
      result.current.form.setField('images', [raw]);
      result.current.polish.polishProductUploads([raw], '');
    });

    await waitFor(() => expect(result.current.polish.isPolishing).toBe(false));
    expect(result.current.form.values.images).toEqual([raw]);
    expect(toast.error).toHaveBeenCalledWith('product_images_polish_failed');
  });

  it('lists the product photo and the variant whose edit failed', async () => {
    vi.mocked(generateProductImage).mockRejectedValue(new Error('502'));
    const { result } = setup();
    const raw = { url: 'blob:raw-1', file: upload('a.jpg') };
    const red = upload('red.jpg');
    act(() => {
      result.current.form.setField('images', [raw]);
      result.current.polish.polishProductUploads([raw], '');
      result.current.polish.polishVariantUpload('v1', red, '');
    });

    await waitFor(() => expect(result.current.polish.isPolishing).toBe(false));
    expect(result.current.polish.failedImageUrls).toEqual(['blob:raw-1']);
    expect(result.current.polish.failedVariantIds).toEqual(['v1']);

    // A new upload for the variant clears its error, and a success leaves it cleared.
    vi.mocked(generateProductImage).mockResolvedValue({ image: PNG, text: null });
    act(() => result.current.polish.polishVariantUpload('v1', upload('red-2.jpg'), ''));
    expect(result.current.polish.failedVariantIds).toEqual([]);
    await waitFor(() => expect(result.current.polish.isPolishing).toBe(false));
    expect(result.current.polish.failedVariantIds).toEqual([]);
  });

  it('clears a product photo error when it is edited again', async () => {
    vi.mocked(generateProductImage).mockRejectedValueOnce(new Error('502'));
    const { result } = setup();
    const raw = { url: 'blob:raw-1', file: upload('a.jpg') };
    act(() => {
      result.current.form.setField('images', [raw]);
      result.current.polish.polishProductUploads([raw], '');
    });
    await waitFor(() => expect(result.current.polish.failedImageUrls).toEqual(['blob:raw-1']));

    act(() => result.current.polish.polishProductUploads([raw], ''));
    expect(result.current.polish.failedImageUrls).toEqual([]);
    await waitFor(() => expect(result.current.polish.isPolishing).toBe(false));
    expect(result.current.form.values.images[0].url).toMatch(/^blob:polished-/);
  });
});
