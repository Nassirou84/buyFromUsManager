import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGetCategories } from '@/api/categories/get-all-categories';
import { ReviewStep } from './ReviewStep';
import { type ProductFormValues, useProductForm } from './use-product-form';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string, opts?: { keyword?: string }) => (opts?.keyword ? `${key}:${opts.keyword}` : key) }),
}));
vi.mock('@/api/categories/get-all-categories', () => ({ useGetCategories: vi.fn() }));

let latest: ProductFormValues;

const Harness: React.FC<{ initial?: Partial<ProductFormValues> }> = ({ initial }) => {
  const { values, setField } = useProductForm(initial);
  latest = values;
  return <ReviewStep values={values} setField={setField} onNext={vi.fn()} onCancel={vi.fn()} />;
};

const chips = (): string[] =>
  within(screen.getByLabelText('keywords').parentElement as HTMLElement)
    .queryAllByRole('button')
    .map((b) => (b.getAttribute('aria-label') ?? '').replace('remove_keyword:', ''));

describe('ReviewStep keywords', () => {
  beforeEach(() => {
    vi.mocked(useGetCategories).mockReturnValue({
      data: [
        {
          id: 1,
          title: 'Informatique',
          subcategories: [
            { id: 11, title: 'Computer or Workstation', markup: 30, keywords: ['Mini PC', 'Gaming PC', 'Server', 'Office PC', 'All in one PC'] },
            { id: 12, title: 'Laptops', markup: 30, keywords: ['Ultrabook'] },
          ],
        },
      ],
    } as never);
  });

  it('inherits the subcategory keywords, which can be removed or added to', () => {
    render(<Harness initial={{ category: 1 }} />);
    const subcategory = screen.getByLabelText('subcategory');

    fireEvent.change(subcategory, { target: { value: '11' } });
    expect(chips()).toEqual(['Mini PC', 'Gaming PC', 'Server', 'Office PC', 'All in one PC']);

    fireEvent.click(screen.getByRole('button', { name: 'remove_keyword:Server' }));
    const input = screen.getByLabelText('keywords');
    fireEvent.change(input, { target: { value: 'Fanless' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(latest.keywords).toEqual(['Mini PC', 'Gaming PC', 'Office PC', 'All in one PC', 'Fanless']);

    // Another subcategory replaces the defaults and keeps the admin's own keyword.
    fireEvent.change(subcategory, { target: { value: '12' } });
    expect(latest.keywords).toEqual(['Ultrabook', 'Fanless']);
  });

  it('keeps the saved keywords of a product being edited', () => {
    render(<Harness initial={{ category: 1, subCategory: 11, keywords: ['Mini PC'] }} />);

    expect(chips()).toEqual(['Mini PC']);
  });
});
