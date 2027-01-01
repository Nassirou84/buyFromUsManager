import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '@/types/product';
import { EditPriceModal } from './EditPriceModal';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

const scrape = vi.fn<(url: string) => Promise<unknown>>();
vi.mock('@/api/product/scrape-product-url', () => ({ default: (url: string) => scrape(url) }));

const product = {
  id: 1,
  uid: 'P-1',
  title: 'Casque',
  usdPrice: 40,
  fullPrice: 60,
  scrappingUrl: 'https://www.amazon.com/dp/B0TEST',
} as Product;

const renderModal = (overrides: Partial<Product> = {}): ReturnType<typeof vi.fn> => {
  const onSave = vi.fn();
  render(<EditPriceModal product={{ ...product, ...overrides }} isOpen onClose={vi.fn()} onSave={onSave} />);
  return onSave;
};

const sourceCost = (): HTMLInputElement => screen.getByLabelText('source_cost_label');
const retail = (): HTMLInputElement => screen.getByLabelText('retail_price_usd');

describe('EditPriceModal', () => {
  beforeEach(() => {
    scrape.mockReset();
  });

  it('scrapes the source and keeps only the price as the source cost', async () => {
    scrape.mockResolvedValue({ title: 'Other title', brand: 'X', usdPrice: 52.499, photos: [{ url: 'x' }] });
    const onSave = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'scrape_price_btn' }));

    await waitFor(() => expect(sourceCost()).toHaveValue(52.5));
    expect(scrape).toHaveBeenCalledWith('https://www.amazon.com/dp/B0TEST');
    expect(screen.getByRole('status')).toHaveTextContent('scrape_price_found:52.50|40.00');
    // Retail from the pricing method: (52.5 + 11 + 6.56 + 10 minimum margin) × 1.18 = 94.47, + 3% payment fees = 97.30, to the dollar.
    expect(retail()).toHaveValue(97);

    fireEvent.click(screen.getByRole('button', { name: 'update_retail_price' }));
    expect(onSave).toHaveBeenCalledWith('P-1', 97, 52.5);
  });

  it('lets the source cost be typed, and leaves it out when unchanged', () => {
    const onSave = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'update_retail_price' }));
    expect(onSave).toHaveBeenLastCalledWith('P-1', 60, undefined);

    fireEvent.change(sourceCost(), { target: { value: '30' } });
    expect(retail()).toHaveValue(67);
    // The payment fees included in the $67 retail price: 67 × 3 / 103.
    expect(screen.getByText('$1.95')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'update_retail_price' }));
    expect(onSave).toHaveBeenLastCalledWith('P-1', 67, 30);

    fireEvent.change(sourceCost(), { target: { value: '' } });
    expect(screen.getByText('source_cost_invalid')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'update_retail_price' })).toBeDisabled();
  });

  it('keeps the current cost when the scrape fails or finds no price', async () => {
    scrape.mockResolvedValueOnce({ title: 'No price' });
    renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'scrape_price_btn' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('scrape_price_not_found'));
    expect(sourceCost()).toHaveValue(40);

    scrape.mockRejectedValueOnce({ error: 'Scrapper service unavailable' });
    fireEvent.click(screen.getByRole('button', { name: 'scrape_price_btn' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('scrape_price_failed'));
    expect(sourceCost()).toHaveValue(40);
  });

  it('opening keeps the current retail price, and shows the pricing method for the cost', () => {
    renderModal({ usdPrice: 75, fullPrice: 110 });

    // The catalogue price is not changed just by opening the modal.
    expect(retail()).toHaveValue(110);
    // $75 → (75 + 11 + 9.38 + 11.25) × 1.18 = 125.82, + 3% payment fees (3.77) = 129.59 → $130.
    expect(screen.getByText('+$11.00')).toBeInTheDocument();
    expect(screen.getByText('+$9.38')).toBeInTheDocument();
    expect(screen.getByText('+$11.25')).toBeInTheDocument();
    expect(screen.getByText('($129.59)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'pricing_method_apply:130' }));
    expect(retail()).toHaveValue(130);
    expect(screen.queryByRole('button', { name: 'pricing_method_apply:130' })).not.toBeInTheDocument();
  });

  it('the retail price can still be typed by hand', () => {
    const onSave = renderModal();
    fireEvent.change(sourceCost(), { target: { value: '300' } });
    expect(retail()).toHaveValue(501);

    fireEvent.change(retail(), { target: { value: '499' } });
    fireEvent.click(screen.getByRole('button', { name: 'update_retail_price' }));
    expect(onSave).toHaveBeenLastCalledWith('P-1', 499, 300);

    // Clearing the cost leaves the retail price alone.
    fireEvent.change(sourceCost(), { target: { value: '' } });
    expect(retail()).toHaveValue(499);
  });

  it('links to the source listing in a new tab', () => {
    renderModal();
    const link = screen.getByRole('link', { name: 'open_source_listing:amazon.com' });
    expect(link).toHaveAttribute('href', 'https://www.amazon.com/dp/B0TEST');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('breaks down each variant, and reprices the ones a scrape finds', async () => {
    scrape.mockResolvedValue({ usdPrice: 40, variants: [{ name: 'small', price: 300 }] });
    const onSave = renderModal({
      variants: [
        { id: 'a', title: 'Small', price: 50 },
        { id: 'b', title: 'Large', price: 90 },
      ],
      variantSourcePrices: { a: 19 },
    });
    expect(screen.getByLabelText('Small source_cost_label')).toHaveValue(19);
    expect(screen.getByLabelText('Large source_cost_label')).toHaveValue(null);

    fireEvent.click(screen.getByRole('button', { name: 'scrape_price_btn' }));
    await waitFor(() => expect(screen.getByLabelText('Small variant_price')).toHaveValue(501));
    expect(screen.getByRole('status')).toHaveTextContent('scrape_variants_found:1|2');
    expect(screen.getByLabelText('Large variant_price')).toHaveValue(90);

    fireEvent.click(screen.getByRole('button', { name: 'update_retail_price' }));
    expect(onSave).toHaveBeenCalledWith('P-1', 80, undefined, [{ id: 'a', title: 'Small', price: 501, sourcePrice: 300 }]);
  });

  it('gives every variant the product price when the source prices none of them', async () => {
    scrape.mockResolvedValue({ usdPrice: 300, variants: [{ name: 'Black' }] });
    renderModal({
      variants: [
        { id: 'a', title: 'Noir', price: 50 },
        { id: 'b', title: 'Blanc', price: 90 },
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: 'scrape_price_btn' }));
    await waitFor(() => expect(screen.getByLabelText('Noir source_cost_label')).toHaveValue(300));
    expect(screen.getByLabelText('Blanc source_cost_label')).toHaveValue(300);
    expect(screen.getByLabelText('Blanc variant_price')).toHaveValue(501);
    expect(screen.getByRole('status')).toHaveTextContent('scrape_variants_found:2|2');
  });

  it('matches a renamed variant on the source id, and saves the id of one matched by name', async () => {
    scrape.mockResolvedValue({
      usdPrice: 40,
      variants: [
        { name: 'Black', asin: 'B01', price: 300 },
        { name: 'White', asin: 'B02', price: 19 },
      ],
    });
    const onSave = renderModal({
      variants: [
        { id: 'a', title: 'Noir', price: 50 },
        { id: 'b', title: 'White', price: 90 },
      ],
      variantSourceIds: { a: 'B01' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'scrape_price_btn' }));
    await waitFor(() => expect(screen.getByLabelText('Noir source_cost_label')).toHaveValue(300));
    fireEvent.click(screen.getByRole('button', { name: 'update_retail_price' }));
    expect(onSave.mock.calls[0]?.[3]).toEqual([
      expect.objectContaining({ id: 'a', sourcePrice: 300, sourceId: 'B01' }),
      expect.objectContaining({ id: 'b', sourcePrice: 19, sourceId: 'B02' }),
    ]);
  });

  it('cannot scrape a product without a source URL', () => {
    renderModal({ scrappingUrl: undefined });
    expect(screen.getByRole('button', { name: 'scrape_price_btn' })).toBeDisabled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
