import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '@/types/product';
import { ProductTable } from './ProductTable';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));

const product = (overrides: Partial<Product>): Product =>
  ({ id: 1, uid: 'P1', slug: 'p1', title: 'Shirt', seller: 'Amazon', isAvailable: true, images: [], ...overrides }) as unknown as Product;

const renderTable = (products: Product[]): void => {
  render(
    <ProductTable
      products={products}
      selectedIds={[]}
      onToggleSelect={vi.fn()}
      onSelectAll={vi.fn()}
      onQuickEditPrice={vi.fn()}
      onRescrapeProduct={vi.fn()}
      currentPage={1}
      totalPages={1}
      onPageChange={vi.fn()}
      totalCount={products.length}
      itemsPerPage={9}
    />,
  );
};

describe('ProductTable supplier link', () => {
  it('links the supplier name to the scraped page', () => {
    renderTable([product({ scrappingUrl: 'https://www.amazon.com/dp/B000TEST' })]);

    const link = screen.getByRole('link', { name: 'Amazon – view_on_supplier_site' });
    expect(link).toHaveAttribute('href', 'https://www.amazon.com/dp/B000TEST');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows a plain supplier name without a scraping url, or with one that is not http(s)', () => {
    renderTable([product({ uid: 'P1' }), product({ id: 2, uid: 'P2', scrappingUrl: 'javascript:alert(1)' })]);

    expect(screen.getAllByText('Amazon')).toHaveLength(2);
    expect(screen.queryByRole('link', { name: /view_on_supplier_site/ })).not.toBeInTheDocument();
  });
});
