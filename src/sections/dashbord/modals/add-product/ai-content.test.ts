import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildAiContentPayload, mergeAiVariants } from './ai-content';
import { useProductForm } from './use-product-form';

const EXISTING = [
  { id: '41', title: 'Red', price: 30, sourcePrice: 20, image: 'https://cdn/red.jpg' },
  { id: '42', title: 'Blue', price: 31, image: '' },
];

describe('mergeAiVariants', () => {
  it('keeps the id, price and image of each kept variant and takes the French title', () => {
    const merged = mergeAiVariants([{ title: 'Bleu', sourceIndex: 1 }, { title: 'Rouge', sourceIndex: 0 }], EXISTING, 10);

    expect(merged.map((v) => [v.id, v.title, v.price, v.image])).toEqual([
      ['42', 'Bleu', 31, ''],
      ['41', 'Rouge', 30, 'https://cdn/red.jpg'],
    ]);
    expect(merged[1].sourcePrice).toBe(20);
  });

  it('never gives two variants the same id', () => {
    const merged = mergeAiVariants([{ title: 'Rouge', sourceIndex: 0 }, { title: 'Rouge mat', sourceIndex: 0 }], EXISTING, 10);

    expect(merged[0].id).toBe('41');
    expect(merged[1].id).not.toBe('41');
  });
});

describe('buildAiContentPayload', () => {
  it('sends the form as it is, over the scrape data, with which variants have a picture', () => {
    const { result } = renderHook(() =>
      useProductForm({ title: 'Edited title', details: [{ name: 'Color', value: 'Red' }], variants: EXISTING }),
    );
    const payload = buildAiContentPayload(
      result.current.values,
      { asin: 'B0TEST', title: 'Scraped title' },
    );

    expect(payload).toMatchObject({
      asin: 'B0TEST',
      title: 'Edited title',
      details: [{ type: 'Color', value: 'Red' }],
      variants: [{ title: 'Red', price: 30, image: 'https://cdn/red.jpg' }, { title: 'Blue', price: 31 }],
    });
  });
});
