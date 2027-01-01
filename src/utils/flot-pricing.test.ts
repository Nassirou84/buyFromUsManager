import { describe, expect, it } from 'vitest';
import { calculateRetailPrice } from './flot-pricing';

describe('calculateRetailPrice', () => {
  // The examples of the pricing method.
  it.each([
    // P, LLC fee (min $11), duties, margin (min $10), payment fees, exact retail, rounded retail
    // $19: 15% is $2.85, raised to the $10 minimum.
    [19, 11, 2.38, 10, 1.5, 51.5, 52],
    // $66.67: 15% is exactly $10.
    [66.67, 11, 8.33, 10, 3.4, 116.69, 117],
    [75, 11, 9.38, 11.25, 3.77, 129.59, 130],
    [300, 30, 37.5, 45, 14.6, 501.35, 501],
    // LLC fee capped at $50; 15% ($199.50) still under the $200 margin cap.
    [1330, 50, 166.25, 199.5, 61.8, 2121.79, 2122],
    // Margin capped at $200.
    [2000, 50, 250, 200, 88.5, 3038.5, 3039],
  ])('$%s source cost', (cost, llcFee, duties, margin, paymentFee, exactRetail, retail) => {
    expect(calculateRetailPrice(cost)).toMatchObject({ sourceCost: cost, llcFee, duties, margin, paymentFee, exactRetail, retail });
  });

  it('adds 18% VAT on the subtotal', () => {
    const price = calculateRetailPrice(300);
    expect(price?.subtotal).toBe(412.5);
    expect(price?.vat).toBe(74.25);
  });

  it('adds 3% payment fees on the total with VAT', () => {
    const price = calculateRetailPrice(300);
    // 412.50 + 74.25 VAT = 486.75; 3% of it is 14.60.
    expect(price?.paymentFee).toBe(14.6);
    expect(price?.exactRetail).toBe(501.35);
  });

  it('has no price without a source cost', () => {
    expect(calculateRetailPrice(0)).toBeNull();
    expect(calculateRetailPrice(-5)).toBeNull();
    expect(calculateRetailPrice(Number.NaN)).toBeNull();
  });
});
