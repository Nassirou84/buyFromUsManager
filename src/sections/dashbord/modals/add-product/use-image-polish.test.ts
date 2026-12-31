import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductVariant } from '../../types';
import type { ProductFormValues, ProductImage } from './use-product-form';
import { useImagePolish } from './use-image-polish';
import type * as PolishModule from './polish-variant-images';
import type { PolishContext } from './polish-context';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/categories/get-all-categories', () => ({
  useGetCategories: () => ({
    data: [
      { id: 1, title: 'Ordinateur', subcategories: [{ id: 11, title: 'PC & Ultrabooks' }, { id: 12, title: 'Écrans & Moniteurs' }] },
      { id: 2, title: 'Mode', subcategories: [{ id: 21, title: 'Chaussures' }] },
    ],
  }),
}));

type PolishFn<T> = (source: T, title: string, quick?: boolean, context?: PolishContext) => Promise<File>;
const polishUploadedImage = vi.fn<PolishFn<File>>();
const polishVariantImage = vi.fn<PolishFn<string>>();
vi.mock('./polish-variant-images', async (importOriginal) => ({
  ...(await importOriginal<typeof PolishModule>()),
  polishUploadedImage: (...args: Parameters<PolishFn<File>>) => polishUploadedImage(...args),
  polishVariantImage: (...args: Parameters<PolishFn<string>>) => polishVariantImage(...args),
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
  it('sends the product details like the image helper, and the laptop edit for a laptop subcategory', async () => {
    const scraped = { url: 'https://cdn/laptop.jpg' };
    const { setField } = makeForm([scraped], []);
    polishVariantImage.mockResolvedValue(png('a.png'));
    const product = {
      brand: 'MSI',
      category: 1,
      subCategory: 11,
      features: ['RGB keyboard'],
      details: [{ name: 'Processeur', value: 'Intel Core i7' }],
    };
    const { result } = renderHook(() => useImagePolish(setField, [], product));

    act(() => result.current.polishImages([scraped], 'MSI Katana 15'));
    await waitFor(() => expect(result.current.isPolishing).toBe(false));

    expect(polishVariantImage).toHaveBeenCalledWith(scraped.url, 'MSI Katana 15', false, {
      brand: 'MSI',
      category: 'Ordinateur',
      subcategory: 'PC & Ultrabooks',
      description: undefined,
      features: ['RGB keyboard'],
      specs: ['Processeur: Intel Core i7'],
      editWallpaper: true,
    });
  });

  it("puts an electronics variant's specs on a card, and none for a variant without specs", async () => {
    const withSpecs = { id: 'v1', title: '16 Go / 512 Go SSD', price: 900, image: 'https://cdn/v1.jpg' };
    const colourOnly = { id: 'v2', title: 'Noir', price: 900, image: 'https://cdn/v2.jpg' };
    const { form, setField } = makeForm([], [withSpecs, colourOnly]);
    polishVariantImage.mockResolvedValue(png('v.png'));
    const { result } = renderHook(() => useImagePolish(setField, form.variants, { category: 1, subCategory: 11 }));

    act(() => result.current.polishVariants([withSpecs, colourOnly], 'HP Pavilion'));
    await waitFor(() => expect(result.current.isPolishing).toBe(false));

    const contextFor = (url: string): PolishContext | undefined => polishVariantImage.mock.calls.find((c) => c[0] === url)?.[3];
    expect(contextFor(withSpecs.image)).toMatchObject({ variantSpecs: ['16 Go', '512 Go SSD'], editWallpaper: true });
    expect(contextFor(colourOnly.image)?.variantSpecs).toBeUndefined();
  });

  it('adds no variant card outside electronics and accessories', async () => {
    const shoe = { id: 'v1', title: 'Taille 42 / Rouge', price: 90, image: 'https://cdn/shoe.jpg' };
    const { form, setField } = makeForm([], [shoe]);
    polishVariantImage.mockResolvedValue(png('v.png'));
    const { result } = renderHook(() => useImagePolish(setField, form.variants, { category: 2, subCategory: 21 }));

    act(() => result.current.polishVariants([shoe], 'Sneaker'));
    await waitFor(() => expect(result.current.isPolishing).toBe(false));

    expect(polishVariantImage.mock.calls[0][3]?.variantSpecs).toBeUndefined();
  });

  it('leaves the wallpaper alone outside laptops, and sends no specs for fashion', async () => {
    const scraped = { url: 'https://cdn/a.jpg' };
    const { setField } = makeForm([scraped], []);
    polishVariantImage.mockResolvedValue(png('a.png'));
    const details = [{ name: 'Taille', value: '42' }];
    const { result, rerender } = renderHook(({ subCategory }) => useImagePolish(setField, [], { subCategory, details }), {
      initialProps: { subCategory: 12 },
    });

    act(() => result.current.polishImages([scraped], 'Monitor'));
    await waitFor(() => expect(result.current.isPolishing).toBe(false));
    expect(polishVariantImage.mock.calls[0][3]).toMatchObject({ subcategory: 'Écrans & Moniteurs', specs: ['Taille: 42'], editWallpaper: undefined });

    rerender({ subCategory: 21 });
    act(() => result.current.polishImages([{ url: 'https://cdn/b.jpg' }], 'Sneaker'));
    await waitFor(() => expect(result.current.isPolishing).toBe(false));
    expect(polishVariantImage.mock.calls[1][3]).toMatchObject({ category: 'Mode', specs: [], editWallpaper: undefined });
  });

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
    expect(polishVariantImage).toHaveBeenCalledWith('https://cdn/a.jpg', 'Shirt', false, expect.any(Object));
    expect(polishUploadedImage).toHaveBeenCalledWith(upload.file, 'Shirt', false, expect.any(Object));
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
    expect(polishVariantImage).toHaveBeenCalledWith('https://cdn/red.jpg', 'Shirt - Red', false, expect.any(Object));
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
