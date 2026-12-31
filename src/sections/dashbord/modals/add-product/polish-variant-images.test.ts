import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateProductImage } from '@/api/product/generate-image';
import { forEachWithLimit, loadImageInMemory, polishUploadedImage, polishVariantImage } from './polish-variant-images';

vi.mock('@/api/product/generate-image', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  generateProductImage: vi.fn(),
}));

const URL_A = 'https://m.media-amazon.com/images/I/red.jpg';
const PNG = { mimeType: 'image/png', data: btoa('png-bytes') };

const fetchReturning = (body: Blob, ok = true): ReturnType<typeof vi.fn> =>
  vi.fn().mockResolvedValue({ ok, blob: () => Promise.resolve(body) });

describe('polish-variant-images', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(generateProductImage).mockResolvedValue({ image: PNG, text: null });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('downloads an image into memory', async () => {
    vi.stubGlobal('fetch', fetchReturning(new Blob(['x'], { type: 'image/avif' })));

    const file = await loadImageInMemory(URL_A, 'variant');

    expect(fetch).toHaveBeenCalledWith(URL_A, { mode: 'cors', credentials: 'omit' });
    expect(file?.type).toBe('image/avif');
  });

  it.each([
    ['a network or CORS error', vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))],
    ['an error status', fetchReturning(new Blob(['x'], { type: 'image/jpeg' }), false)],
    ['something that is not an image', fetchReturning(new Blob(['<html>'], { type: 'text/html' }))],
  ])('gives up on %s', async (_, fetchMock) => {
    vi.stubGlobal('fetch', fetchMock);

    expect(await loadImageInMemory(URL_A, 'variant')).toBeNull();
  });

  it('sends the in-memory image to be polished and returns the result as a file', async () => {
    vi.stubGlobal('fetch', fetchReturning(new Blob(['x'], { type: 'image/jpeg' })));

    const file = await polishVariantImage(URL_A, 'Nike Air Max 90 - Red');

    const vars = vi.mocked(generateProductImage).mock.calls[0][0];
    expect(vars.mode).toBe('polish');
    expect(vars.title).toBe('Nike Air Max 90 - Red');
    expect('file' in vars.source && vars.source.file.type).toBe('image/jpeg');
    expect(file.type).toBe('image/png');
    expect(file.name).toMatch(/\.png$/);
  });

  it('sends the product details with an AI polish, but not with the quick clean-up', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const context = { subcategory: 'PC & Ultrabooks', specs: ['Processeur: Intel Core i7'], editWallpaper: true, variantSpecs: ['16 Go'] };

    await polishVariantImage(URL_A, 'Laptop', false, context);
    await polishUploadedImage(new File(['x'], 'up.png', { type: 'image/png' }), 'Laptop', true, context);

    expect(vi.mocked(generateProductImage).mock.calls[0][0]).toMatchObject({ mode: 'polish', title: 'Laptop', ...context });
    const quick = vi.mocked(generateProductImage).mock.calls[1][0];
    expect(quick.mode).toBe('quick');
    expect(quick.editWallpaper).toBeUndefined();
    expect(quick.specs).toBeUndefined();
    expect(quick.variantSpecs).toBeUndefined();
  });

  it('lets the backend download the image when the browser may not read it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await polishVariantImage(URL_A, '');

    expect(vi.mocked(generateProductImage).mock.calls[0][0]).toMatchObject({ mode: 'polish', source: { url: URL_A }, title: undefined });
  });

  it('runs at most the given number of tasks at once', async () => {
    let running = 0;
    let peak = 0;
    const done: number[] = [];

    await forEachWithLimit([1, 2, 3, 4, 5], 2, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      done.push(n);
      running--;
    });

    expect(peak).toBe(2);
    expect(done.sort()).toEqual([1, 2, 3, 4, 5]);
  });
});
