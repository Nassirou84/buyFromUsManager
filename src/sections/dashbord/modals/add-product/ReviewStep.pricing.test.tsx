import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGetCategories } from '@/api/categories/get-all-categories';
import { ReviewStep } from './ReviewStep';
import { VariantsSection } from './VariantsSection';
import { type ProductFormValues, useProductForm } from './use-product-form';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string) => key }),
}));
vi.mock('@/api/categories/get-all-categories', () => ({ useGetCategories: vi.fn() }));

let latest: ProductFormValues;

const Harness: React.FC<{ initial?: Partial<ProductFormValues>; editing?: boolean }> = ({ initial, editing = false }) => {
  const { values, setField } = useProductForm(initial);
  latest = values;
  return <ReviewStep values={values} setField={setField} onNext={vi.fn()} onCancel={vi.fn()} preserveInitialPricing={editing} />;
};

const cost = (): HTMLElement => screen.getByLabelText('source_cost_usd');
const subcategory = (): HTMLElement => screen.getByLabelText('subcategory');

describe('ReviewStep pricing (Flot pricing method)', () => {
  beforeEach(() => {
    vi.mocked(useGetCategories).mockReturnValue({
      data: [{ id: 1, title: 'Audio', subcategories: [
        { id: 11, title: 'Headphones', markup: 30, keywords: [] },
        { id: 12, title: 'Speakers', markup: 80, keywords: [] },
      ] }],
    } as never);
  });

  it('prices a new listing from its source cost, whatever the subcategory', () => {
    render(<Harness initial={{ category: 1, usdPrice: 75 }} />);
    // $75 → (75 + 11 + 9.38 + 11.25) × 1.18 = 125.82, + 3% payment fees = 129.59 → $130.
    expect(latest.retailPrice).toBe(130);

    fireEvent.change(subcategory(), { target: { value: '12' } });
    expect(latest.retailPrice).toBe(130);

    fireEvent.change(cost(), { target: { value: '300' } });
    expect(latest.usdPrice).toBe(300);
    expect(latest.retailPrice).toBe(501);
  });

  it('keeps the saved price of a product being edited until its cost changes', () => {
    render(<Harness initial={{ category: 1, subCategory: 11, usdPrice: 75, retailPrice: 110 }} editing />);
    expect(latest.retailPrice).toBe(110);

    fireEvent.change(subcategory(), { target: { value: '12' } });
    expect(latest.retailPrice).toBe(110);

    // The breakdown offers the formula price without applying it.
    fireEvent.click(screen.getByRole('button', { name: 'pricing_method_apply' }));
    expect(latest.retailPrice).toBe(130);

    fireEvent.change(cost(), { target: { value: '19' } });
    expect(latest.retailPrice).toBe(52);
  });

  it('a retail price typed by hand is kept', () => {
    render(<Harness initial={{ category: 1, usdPrice: 75 }} />);
    fireEvent.change(screen.getByLabelText('target_retail_price_usd'), { target: { value: '140' } });
    expect(latest.retailPrice).toBe(140);
    expect(latest.usdPrice).toBe(75);
  });
});

describe('VariantsSection recalculation', () => {
  it('prices each variant from its own source price', () => {
    const onChange = vi.fn<(variants: unknown[]) => void>();
    render(
      <VariantsSection
        variants={[
          { id: 'a', title: 'Small', price: 19, sourcePrice: 19, image: '' },
          { id: 'b', title: 'Large', price: 999, sourcePrice: 300, image: '' },
          { id: 'c', title: 'Added by hand', price: 0, image: '' },
        ]}
        defaultPrice={126}
        sourceCost={75}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /recalculate_variant_prices/ }));
    // A variant without a price of its own falls back to the product's source cost ($75 → $130).
    const repriced = onChange.mock.calls[0][0] as { price: number }[];
    expect(repriced.map((v) => v.price)).toEqual([52, 501, 130]);
  });
});
