import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveHomeSlider } from '@/api/home-slider/home-sliders';
import type { HomeSlider } from '@/types/home-slider';
import { HomeSliderEditor } from './HomeSliderEditor';
import { moveItem } from './slider-items';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/home-slider/home-sliders', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const { useMutation } = await import('@tanstack/react-query');
  const save = vi.fn();
  return { ...actual, saveHomeSlider: save, useSaveHomeSlider: () => useMutation({ mutationFn: save }) };
});
vi.mock('@/api/product/get-all-products', () => ({
  default: () => ({
    data: { products: [{ id: 30, title: 'Lampe', isAvailable: true, photos: [] }], totalItems: 1 },
    isLoading: false,
    isError: false,
  }),
}));
vi.mock('@/api/deal/deals', () => ({
  useGetDeals: () => ({
    data: [{ id: 7, title: 'Soldes', slug: 'soldes', status: 'ended', color: '#E11D48', imageUrl: null, endsAt: '', productCount: 2 }],
    isLoading: false,
    isError: false,
  }),
}));
vi.mock('@/api/collection/get-collections', () => ({ default: () => ({ data: [], isLoading: false, isError: false }) }));

const SLIDER: HomeSlider = {
  platform: 'web',
  mode: 'products',
  isActive: true,
  title: 'Nouveautés',
  intervalSeconds: 5,
  itemIds: [10, 20],
  items: [
    { type: 'product', id: 10, title: 'Chemise', imageUrl: null, visible: true, hiddenReason: null },
    { type: 'product', id: 20, title: 'Veste', imageUrl: null, visible: false, hiddenReason: 'product_unavailable' },
  ],
  updatedAt: '2026-12-07T10:00:00+00:00',
  updatedBy: 'Test Admin',
};

const renderEditor = (slider: HomeSlider = SLIDER): void => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <HomeSliderEditor slider={slider} />
    </QueryClientProvider>,
  );
};

const slideTitles = (): string[] =>
  within(screen.getByRole('list')).getAllByRole('listitem').map((li) => li.querySelector('p')?.textContent ?? '');

describe('HomeSliderEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(saveHomeSlider).mockImplementation(async ({ data }) => ({ ...SLIDER, ...data, updatedAt: '2026-12-07T11:00:00+00:00' }));
  });

  it('saves the picked items in the order they were arranged', async () => {
    renderEditor();
    const save = screen.getByRole('button', { name: 'home_slider_save' });
    expect(save).toBeDisabled();

    fireEvent.click(within(screen.getAllByRole('listitem')[1]).getByRole('button', { name: 'home_slider_move_up' }));
    fireEvent.click(screen.getByRole('button', { name: 'home_slider_add Lampe' }));
    expect(slideTitles()).toEqual(['Veste', 'Chemise', 'Lampe']);
    fireEvent.click(save);

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('home_slider_saved'));
    expect(vi.mocked(saveHomeSlider).mock.calls[0][0]).toEqual({
      platform: 'web',
      data: { mode: 'products', isActive: true, title: 'Nouveautés', intervalSeconds: 5, itemIds: [20, 10, 30] },
    });
  });

  it('flags a picked item the storefront does not show', () => {
    renderEditor();

    expect(screen.getByText('home_slider_hidden_product_unavailable')).toBeInTheDocument();
    expect(screen.getByText('home_slider_hidden_count')).toBeInTheDocument();
  });

  it('clears the picks when the showcase changes, and explains the automatic deals', () => {
    renderEditor();

    fireEvent.click(screen.getByRole('button', { name: 'home_slider_mode_deals' }));

    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
    expect(screen.getByText('home_slider_deals_auto')).toBeInTheDocument();
    // An ended deal can be picked, but is flagged as not shown.
    expect(screen.getByText('home_slider_hidden_deal_ended')).toBeInTheDocument();
  });

  it('shows why the backend refused the settings and keeps the changes', async () => {
    vi.mocked(saveHomeSlider).mockRejectedValue({ error: 'items_required' });
    renderEditor();

    fireEvent.click(screen.getByRole('button', { name: 'home_slider_mode_collections' }));
    fireEvent.click(screen.getByRole('button', { name: 'home_slider_save' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('home_slider_error_items_required'));
    expect(screen.getByRole('button', { name: 'home_slider_mode_collections' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('moveItem', () => {
  it('moves within bounds only', () => {
    expect(moveItem([1, 2, 3], 2, -1)).toEqual([1, 3, 2]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
  });
});
