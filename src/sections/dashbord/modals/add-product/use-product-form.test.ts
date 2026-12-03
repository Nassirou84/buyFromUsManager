import { describe, expect, it } from 'vitest';
import { buildProductFormData } from './use-product-form';
import { SIZE_TYPES } from './constants';

const base = { images: [], details: [], features: [], keywords: [], variants: [] };

describe('product form data', () => {
  it('sends the extended warranty as a yes/no flag', () => {
    expect(buildProductFormData({ ...base, extendedWarranty: true } as never).get('extendedWarranty')).toBe('true');
    expect(buildProductFormData({ ...base, extendedWarranty: false } as never).get('extendedWarranty')).toBe('false');
  });

  it('never sends an extended warranty for a used product', () => {
    const used = { ...base, productCondition: 'used', extendedWarranty: true };
    expect(buildProductFormData(used as never).get('extendedWarranty')).toBe('false');
    expect(buildProductFormData({ ...used, productCondition: 'refurbished' } as never).get('extendedWarranty')).toBe('true');
  });

  it('offers the children and baby size types (same values as the API SizeTypeEnum)', () => {
    expect(SIZE_TYPES).toEqual(['clothing', 'pants', 'shoe', 'baby_clothing', 'kids_clothing', 'kids_shoe']);
    const fd = buildProductFormData({ ...base, sizeSupport: true, sizeType: 'kids_shoe' } as never);
    expect([fd.get('sizeSupport'), fd.get('sizeType')]).toEqual(['true', 'kids_shoe']);
  });
});
