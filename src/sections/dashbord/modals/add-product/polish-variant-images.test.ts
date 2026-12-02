import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateProductImage } from '@/api/product/generate-image';
import { forEachWithLimit, loadImageInMemory, polishVariantImage, polishVariantImages } from './polish-variant-images';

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

  it('reports each polished image and counts the failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    vi.mocked(generateProductImage)
      .mockResolvedValueOnce({ image: PNG, text: null })
      .mockRejectedValueOnce({ error: 'The image generation failed' });
    const onPolished = vi.fn();
    const onSettled = vi.fn();

    const failed = await polishVariantImages(
      [
        { id: 'v1', url: URL_A, title: 'Red' },
        { id: 'v2', url: 'https://m.media-amazon.com/images/I/blue.jpg', title: 'Blue' },
      ],
      onPolished,
      onSettled,
    );

    expect(failed).toBe(1);
    expect(onPolished).toHaveBeenCalledTimes(1);
    expect(onPolished).toHaveBeenCalledWith('v1', URL_A, expect.any(File));
    expect(onSettled.mock.calls.map((call) => String(call[0])).sort()).toEqual(['v1', 'v2']);
  });
});
