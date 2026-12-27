import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductVariant } from '../../types';
import type { ProductFormValues, ProductImage } from './use-product-form';
import { useImagePolish } from './use-image-polish';
import type * as PolishModule from './polish-variant-images';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const polishUploadedImage = vi.fn<(file: File, title: string) => Promise<File>>();
const polishVariantImage = vi.fn<(url: string, title: string) => Promise<File>>();
vi.mock('./polish-variant-images', async (importOriginal) => ({
  ...(await importOriginal<typeof PolishModule>()),
  polishUploadedImage: (file: File, title: string) => polishUploadedImage(file, title),
  polishVariantImage: (url: string, title: string) => polishVariantImage(url, title),
}));

const png = (name: string): File => new File(['x'], name, { type: 'image/png' });

// A tiny form store: setField applies updaters to `form`, like useProductForm.
type FormSlice = Pick<ProductFormValues, 'images' | 'variants'>;
const makeForm = (
  images: ProductImage[],
  variants: ProductVariant[],
): { form: FormSlice; setField: Parameters<typeof useImagePolish>[0] } => {
  const form: FormSlice = { images, variants };
  const setField = vi.fn((key: 'images' | 'variants', value: unknown) => {
    const prev = form[key];
    (form as Record<string, unknown>)[key] = typeof value === 'function' ? (value as (p: unknown) => unknown)(prev) : value;
  });
  return { form, setField: setField as unknown as Parameters<typeof useImagePolish>[0] };
};

let blobCount = 0;
beforeEach(() => {
  vi.clearAllMocks();
  blobCount = 0;
  URL.createObjectURL = vi.fn(() => `blob:polished-${++blobCount}`);
  URL.revokeObjectURL = vi.fn();
});

describe('useImagePolish', () => {
  it('polishes a scraped photo and an uploaded photo only when asked', async () => {
    const upload = { url: 'blob:upload', file: png('up.png') };
    const scraped = { url: 'https://cdn/a.jpg' };
    const { form, setField } = makeForm([scraped, upload], []);
    polishVariantImage.mockResolvedValue(png('a.png'));
    polishUploadedImage.mockResolvedValue(png('up.png'));
    const { result } = renderHook(() => useImagePolish(setField, []));

    expect(polishVariantImage).not.toHaveBeenCalled();
    act(() => result.current.polishImages([scraped, upload], 'Shirt'));

    await waitFor(() => expect(result.current.polishingImageUrls).toEqual([]));
    expect(polishVariantImage).toHaveBeenCalledWith('https://cdn/a.jpg', 'Shirt');
    expect(polishUploadedImage).toHaveBeenCalledWith(upload.file, 'Shirt');
    expect(form.images.map((i) => i.url).sort()).toEqual(['blob:polished-1', 'blob:polished-2']);
    expect([...result.current.polishedUrls].sort()).toEqual(['blob:polished-1', 'blob:polished-2']);
  });

  it('keeps the original and flags the photo when the AI fails', async () => {
    const scraped = { url: 'https://cdn/a.jpg' };
    const { form, setField } = makeForm([scraped], []);
    polishVariantImage.mockRejectedValue(new Error('nope'));
    const { result } = renderHook(() => useImagePolish(setField, []));

    act(() => result.current.polishImages([scraped], 'Shirt'));

    await waitFor(() => expect(result.current.failedImageUrls).toEqual(['https://cdn/a.jpg']));
    expect(form.images).toEqual([scraped]);
  });

  it('polishes a variant image unless it was replaced meanwhile, and clears a failure when the image changes', async () => {
    const red = { id: 'v1', title: 'Red', price: 10, image: 'https://cdn/red.jpg' };
    const blue = { id: 'v2', title: 'Blue', price: 10, image: 'https://cdn/blue.jpg' };
    const { form, setField } = makeForm([], [red, blue]);
    let finishRed: (f: File) => void = () => undefined;
    polishVariantImage.mockImplementation((url) =>
      url.includes('red') ? new Promise<File>((resolve) => (finishRed = resolve)) : Promise.reject(new Error('nope')),
    );
    const { result, rerender } = renderHook(({ variants }) => useImagePolish(setField, variants), { initialProps: { variants: form.variants } });

    act(() => result.current.polishVariants([red, blue], 'Shirt'));
    expect(polishVariantImage).toHaveBeenCalledWith('https://cdn/red.jpg', 'Shirt - Red');
    await waitFor(() => expect(result.current.failedVariantIds).toEqual(['v2']));

    // The admin uploads a new red image while the old one is being polished: the result is dropped.
    form.variants = form.variants.map((v) => (v.id === 'v1' ? { ...v, image: 'blob:new-red' } : v));
    // And a new blue image: its failure no longer applies.
    form.variants = form.variants.map((v) => (v.id === 'v2' ? { ...v, image: 'blob:new-blue' } : v));
    rerender({ variants: form.variants });
    await act(async () => finishRed(png('red.png')));

    expect(form.variants.map((v) => v.image)).toEqual(['blob:new-red', 'blob:new-blue']);
    expect(result.current.failedVariantIds).toEqual([]);
  });

  it('drops results still on the way after a reset', async () => {
    const scraped = { url: 'https://cdn/a.jpg' };
    const { form, setField } = makeForm([scraped], []);
    let finish: (f: File) => void = () => undefined;
    polishVariantImage.mockImplementation(() => new Promise<File>((resolve) => (finish = resolve)));
    const { result } = renderHook(() => useImagePolish(setField, []));

    act(() => result.current.polishImages([scraped], 'Shirt'));
    act(() => result.current.reset());
    await act(async () => finish(png('a.png')));

    expect(form.images).toEqual([scraped]);
    expect(result.current.polishingImageUrls).toEqual([]);
    expect(result.current.polishedUrls).toEqual([]);
  });
});
