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
    // Retail from the pricing method: (52.5 + 11 + 6.56 + 7.88) × 1.18 = 91.97, to the dollar.
    expect(retail()).toHaveValue(92);

    fireEvent.click(screen.getByRole('button', { name: 'update_retail_price' }));
    expect(onSave).toHaveBeenCalledWith('P-1', 92, 52.5);
  });

  it('lets the source cost be typed, and leaves it out when unchanged', () => {
    const onSave = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'update_retail_price' }));
    expect(onSave).toHaveBeenLastCalledWith('P-1', 60, undefined);

    fireEvent.change(sourceCost(), { target: { value: '30' } });
    expect(retail()).toHaveValue(58);
    fireEvent.click(screen.getByRole('button', { name: 'update_retail_price' }));
    expect(onSave).toHaveBeenLastCalledWith('P-1', 58, 30);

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
    // $75 → (75 + 11 + 9.38 + 11.25) × 1.18 = 125.82 → $126.
    expect(screen.getByText('+$11.00')).toBeInTheDocument();
    expect(screen.getByText('+$9.38')).toBeInTheDocument();
    expect(screen.getByText('+$11.25')).toBeInTheDocument();
    expect(screen.getByText('($125.82)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'pricing_method_apply:126' }));
    expect(retail()).toHaveValue(126);
    expect(screen.queryByRole('button', { name: 'pricing_method_apply:126' })).not.toBeInTheDocument();
  });

  it('the retail price can still be typed by hand', () => {
    const onSave = renderModal();
    fireEvent.change(sourceCost(), { target: { value: '300' } });
    expect(retail()).toHaveValue(487);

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

  it('cannot scrape a product without a source URL', () => {
    renderModal({ scrappingUrl: undefined });
    expect(screen.getByRole('button', { name: 'scrape_price_btn' })).toBeDisabled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
