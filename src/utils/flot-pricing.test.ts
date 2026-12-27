import { describe, expect, it } from 'vitest';
import { calculateRetailPrice } from './flot-pricing';

describe('calculateRetailPrice', () => {
  // The examples of the pricing method.
  it.each([
    // P, LLC fee (min $11), duties, margin (min $10), exact retail, rounded retail
    // $19: 15% is $2.85, raised to the $10 minimum.
    [19, 11, 2.38, 10, 50, 50],
    // $66.67: 15% is exactly $10.
    [66.67, 11, 8.33, 10, 113.29, 113],
    [75, 11, 9.38, 11.25, 125.82, 126],
    [300, 30, 37.5, 45, 486.75, 487],
    // LLC fee capped at $50, margin capped at $100.
    [1330, 50, 166.25, 100, 1942.58, 1943],
  ])('$%s source cost', (cost, llcFee, duties, margin, exactRetail, retail) => {
    expect(calculateRetailPrice(cost)).toMatchObject({ sourceCost: cost, llcFee, duties, margin, exactRetail, retail });
  });

  it('adds 18% VAT on the subtotal', () => {
    const price = calculateRetailPrice(300);
    expect(price?.subtotal).toBe(412.5);
    expect(price?.vat).toBe(74.25);
  });

  it('has no price without a source cost', () => {
    expect(calculateRetailPrice(0)).toBeNull();
    expect(calculateRetailPrice(-5)).toBeNull();
    expect(calculateRetailPrice(Number.NaN)).toBeNull();
  });
});
