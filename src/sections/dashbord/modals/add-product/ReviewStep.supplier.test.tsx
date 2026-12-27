import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGetCategories } from '@/api/categories/get-all-categories';
import { ReviewStep } from './ReviewStep';
import { buildProductFormData, isValidSupplierLink, type ProductFormValues, useProductForm } from './use-product-form';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string) => key }),
}));
vi.mock('@/api/categories/get-all-categories', () => ({ useGetCategories: vi.fn() }));

let latest: ProductFormValues;
const onNext = vi.fn();

const Harness: React.FC<{ initial?: Partial<ProductFormValues> }> = ({ initial }) => {
  const { values, setField } = useProductForm(initial);
  latest = values;
  return <ReviewStep values={values} setField={setField} onNext={onNext} onCancel={vi.fn()} />;
};

const link = (): HTMLElement => screen.getByLabelText('current_supplier_link_req');
// Submits the form directly: jsdom's native validation of the other fields is not under test here.
const next = (): HTMLElement => screen.getByRole('button', { name: 'next' }).closest('form') as HTMLElement;

describe('ReviewStep supplier link and seller ASIN', () => {
  beforeEach(() => {
    onNext.mockReset();
    vi.mocked(useGetCategories).mockReturnValue({ data: [] } as never);
  });

  it('cannot continue without a supplier link', () => {
    render(<Harness initial={{ title: 'Speaker' }} />);
    fireEvent.submit(next());
    expect(onNext).not.toHaveBeenCalled();
    expect(screen.getByText('current_supplier_link_required')).toBeTruthy();
  });

  it('rejects a link that is not a web address', () => {
    render(<Harness initial={{ title: 'Speaker' }} />);
    fireEvent.change(link(), { target: { value: 'amazon.com/dp/B0' } });
    fireEvent.submit(next());
    expect(onNext).not.toHaveBeenCalled();
    expect(screen.getByText('current_supplier_link_invalid')).toBeTruthy();
  });

  it('continues once a valid link is entered; the seller ASIN is optional', () => {
    render(<Harness initial={{ title: 'Speaker' }} />);
    expect(screen.getByText('recommended')).toBeTruthy();
    fireEvent.change(link(), { target: { value: 'https://www.walmart.com/ip/123' } });
    fireEvent.submit(next());
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(latest.sellerAsin).toBe('');
  });

  it('keeps the scraped link and sends both fields to the API', () => {
    render(<Harness initial={{ title: 'Speaker', currentSupplierLink: 'https://www.amazon.com/dp/B0TEST' }} />);
    fireEvent.change(screen.getByLabelText('seller_asin'), { target: { value: 'B0TEST' } });
    fireEvent.submit(next());
    expect(onNext).toHaveBeenCalledTimes(1);
    const fd = buildProductFormData(latest);
    expect(fd.get('currentSupplierLink')).toBe('https://www.amazon.com/dp/B0TEST');
    expect(fd.get('sellerAsin')).toBe('B0TEST');
  });

  it('fills the seller ASIN from an Amazon supplier link', () => {
    render(<Harness initial={{ title: 'Speaker' }} />);
    expect(screen.queryByRole('button', { name: 'seller_asin_from_link' })).toBeNull();

    fireEvent.change(link(), { target: { value: 'https://www.amazon.com/Speaker/dp/B0D1XD1ZV3/ref=sr_1_1' } });
    fireEvent.click(screen.getByRole('button', { name: 'seller_asin_from_link' }));

    expect(latest.sellerAsin).toBe('B0D1XD1ZV3');
    // Nothing left to fill once the field matches the link.
    expect(screen.queryByRole('button', { name: 'seller_asin_from_link' })).toBeNull();
  });

  it('falls back to the scraped Amazon link when the supplier link is another store', () => {
    render(
      <Harness
        initial={{ title: 'Speaker', currentSupplierLink: 'https://www.walmart.com/ip/123', scrappingUrl: 'https://www.amazon.fr/dp/B07XJ8C8F5' }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'seller_asin_from_link' }));
    expect(latest.sellerAsin).toBe('B07XJ8C8F5');

    fireEvent.change(screen.getByLabelText('seller_asin'), { target: { value: '' } });
    fireEvent.change(link(), { target: { value: 'https://www.ebay.com/itm/1' } });
    // The scraped Amazon link still gives an ASIN.
    expect(screen.getByRole('button', { name: 'seller_asin_from_link' })).toBeTruthy();
  });

  it('only accepts full http(s) links', () => {
    expect(isValidSupplierLink(' https://ebay.com/itm/1 ')).toBe(true);
    expect(isValidSupplierLink('http://x.io')).toBe(true);
    expect(isValidSupplierLink('')).toBe(false);
    expect(isValidSupplierLink('ftp://x.io')).toBe(false);
    expect(isValidSupplierLink('javascript:alert(1)')).toBe(false);
  });
});
