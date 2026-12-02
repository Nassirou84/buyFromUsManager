import { describe, expect, it } from 'vitest';
import { addKeywords, MAX_KEYWORDS, mergeKeywords, removeKeyword, switchSubcategoryKeywords } from './keywords';
import { buildProductFormData } from './use-product-form';

describe('keywords', () => {
  it('adds typed keywords, several at once, without empty ones or duplicates', () => {
    expect(addKeywords(['Mini PC'], '  Gaming   PC , mini pc,, Server ')).toEqual(['Mini PC', 'Gaming PC', 'Server']);
  });

  it('cuts long keywords and stops at the limit', () => {
    expect(addKeywords([], 'a'.repeat(80))).toEqual(['a'.repeat(50)]);
    const full = mergeKeywords([], Array.from({ length: 40 }, (_, i) => `tag ${i}`));
    expect(full).toHaveLength(MAX_KEYWORDS);
  });

  it('removes one keyword', () => {
    expect(removeKeyword(['Mini PC', 'Server'], 'Mini PC')).toEqual(['Server']);
  });

  it('swaps the subcategory defaults and keeps the keywords added by hand', () => {
    const computers = ['Mini PC', 'Gaming PC', 'Server', 'Office PC', 'All in one PC'];
    const laptops = ['Ultrabook', 'Gaming laptop', 'mini pc'];

    // First pick: the defaults come in, keywords already typed stay.
    let keywords = switchSubcategoryKeywords(['Fanless'], [], computers);
    expect(keywords).toEqual([...computers, 'Fanless']);

    // The admin removes "Server", then picks another subcategory.
    keywords = removeKeyword(keywords, 'Server');
    keywords = switchSubcategoryKeywords(keywords, computers, laptops);
    expect(keywords).toEqual(['Ultrabook', 'Gaming laptop', 'mini pc', 'Fanless']);

    // Back to no subcategory: only the admin's own keywords are left.
    expect(switchSubcategoryKeywords(keywords, laptops, [])).toEqual(['Fanless']);
  });

  it('sends the product keywords as JSON when adding a product', () => {
    const fd = buildProductFormData({ keywords: ['Mini PC', 'Fanless'], images: [], details: [], features: [], variants: [] } as never);

    expect(fd.get('keywords')).toBe('["Mini PC","Fanless"]');
  });
});
