import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from '@/utils/axios';
import { generateProductImage } from './generate-image';

vi.mock('@/utils/axios', () => ({ default: { post: vi.fn() } }));

describe('generateProductImage', () => {
  beforeEach(() => {
    vi.mocked(axios.post).mockResolvedValue({ data: { image: { mimeType: 'image/png', data: '' }, text: null } });
  });

  it('sends the reference photos as files or urls', async () => {
    const back = new File(['b'], 'back.png', { type: 'image/png' });

    await generateProductImage({
      mode: 'showcase',
      style: 'studio',
      source: { url: 'https://cdn/front.jpg' },
      references: [{ file: back }, { url: 'https://cdn/side.jpg' }],
    });

    expect(vi.mocked(axios.post).mock.calls[0][0]).toBe('/meta-ai/generate-image');
    const fd = vi.mocked(axios.post).mock.calls[0][1] as FormData;
    expect(fd.get('imageUrl')).toBe('https://cdn/front.jpg');
    expect((fd.getAll('referenceImages[]')[0] as File).name).toBe('back.png');
    expect(fd.getAll('referenceUrls[]')).toEqual(['https://cdn/side.jpg']);
  });

  it('sends the product details', async () => {
    await generateProductImage({
      mode: 'showcase',
      style: 'specs',
      source: { url: 'https://cdn/front.jpg' },
      brand: 'Google',
      description: 'Pixel 10 Pro XL',
      features: ['Tensor G5', 'Triple camera'],
    });

    const fd = vi.mocked(axios.post).mock.calls.at(-1)?.[1] as FormData;
    expect(fd.get('brand')).toBe('Google');
    expect(fd.get('description')).toBe('Pixel 10 Pro XL');
    expect(fd.getAll('features[]')).toEqual(['Tensor G5', 'Triple camera']);
  });

  it('sends no references by default', async () => {
    await generateProductImage({ mode: 'polish', source: { url: 'https://cdn/front.jpg' } });

    const fd = vi.mocked(axios.post).mock.calls.at(-1)?.[1] as FormData;
    expect(fd.has('referenceImages[]')).toBe(false);
    expect(fd.has('referenceUrls[]')).toBe(false);
  });
});
