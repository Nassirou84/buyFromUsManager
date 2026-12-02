import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { GET_PRODUCT_RELATIONS_QUERY_KEY, useGetProductRelations, type ProductRelationsResponse } from '@/api/product/get-product-relations';
import { GET_RELATED_SUGGESTIONS_QUERY_KEY, useGetRelatedSuggestions } from '@/api/product/get-related-suggestions';
import { useGetAutomobileSuggestions } from '@/api/product/get-automobile-suggestions';
import { useAddRelatedProducts, type AddRelatedProductsVars } from '@/api/product/add-related-products';
import { useAddCarCompatibilities } from '@/api/product/add-car-compatibilities';
import { useRemoveRelatedProduct, type RemoveRelatedProductVars } from '@/api/product/remove-related-product';
import { useRemoveCarCompatibility, type RemoveCarCompatibilityVars } from '@/api/product/remove-car-compatibility';
import { ManageRelationsModal } from './ManageRelationsModal';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, opts?: { count?: number; title?: string }) =>
      opts?.count !== undefined ? `${key}:${opts.count}` : opts?.title !== undefined ? `${key}:${opts.title}` : key,
  }),
}));
vi.mock('@/utils/lodash', () => ({ formatWithCurrency: (value: number) => `${value} XOF` }));
vi.mock('use-debounce', () => ({ useDebounce: (value: unknown) => [value] }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/product/get-product-relations', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useGetProductRelations: vi.fn(),
}));
vi.mock('@/api/product/get-related-suggestions', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useGetRelatedSuggestions: vi.fn(),
}));
vi.mock('@/api/product/get-automobile-suggestions', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useGetAutomobileSuggestions: vi.fn(),
}));
vi.mock('@/api/product/add-related-products', () => ({ useAddRelatedProducts: vi.fn() }));
vi.mock('@/api/product/add-car-compatibilities', () => ({ useAddCarCompatibilities: vi.fn() }));
vi.mock('@/api/product/remove-related-product', () => ({ useRemoveRelatedProduct: vi.fn() }));
vi.mock('@/api/product/remove-car-compatibility', () => ({ useRemoveCarCompatibility: vi.fn() }));

interface MutateCallbacks {
  onSuccess: () => void;
  onError: () => void;
}
const removeRelated = vi.fn<(vars: RemoveRelatedProductVars, callbacks: MutateCallbacks) => void>();
const removeCar = vi.fn<(vars: RemoveCarCompatibilityVars, callbacks: MutateCallbacks) => void>();
const addRelated = vi.fn<(vars: AddRelatedProductsVars, callbacks: MutateCallbacks) => void>();

const phone = { uid: 'P-phone', title: 'Nothing Phone 4a Pro' };
const mats = { uid: 'P-mats', title: 'Floor Mats for Mazda 6' };

const PHONE_RELATIONS: ProductRelationsResponse = {
  product: { ...phone, category: 'Electronique' },
  isAutomobile: false,
  related: [
    { uid: 'P-case', title: 'MAKAVO Case for Nothing Phone 4a Pro', coverImage: null, actualPrice: 15000, relationType: 'accessories' },
    { uid: 'P-ear', title: 'Nothing Ear (3)', coverImage: null, actualPrice: 90000, relationType: 'complementary' },
  ],
  automobiles: [],
};

const MATS_RELATIONS: ProductRelationsResponse = {
  product: { ...mats, category: 'Automobile' },
  isAutomobile: true,
  related: [],
  automobiles: [
    { id: 4, automobileType: 'car', brand: 'Mazda', model: 'Mazda6', year: 2015, trim: 'Grand Touring', engineType: null, transmissionType: null, bodyStyle: '4d sedan' },
  ],
};

const mockRelations = (data: ProductRelationsResponse | undefined): void => {
  vi.mocked(useGetProductRelations).mockReturnValue({ data, isLoading: false, isError: false } as never);
};

let queryClient: QueryClient;
const renderModal = (product: { uid: string; title: string } | null, onClose = vi.fn()): void => {
  render(
    <QueryClientProvider client={queryClient}>
      <ManageRelationsModal product={product} onClose={onClose} />
    </QueryClientProvider>,
  );
};

describe('ManageRelationsModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient();
    mockRelations(PHONE_RELATIONS);
    vi.mocked(useRemoveRelatedProduct).mockReturnValue({ mutate: removeRelated, isPending: false } as never);
    vi.mocked(useRemoveCarCompatibility).mockReturnValue({ mutate: removeCar, isPending: false } as never);
    vi.mocked(useAddRelatedProducts).mockReturnValue({ mutate: addRelated, isPending: false } as never);
    vi.mocked(useAddCarCompatibilities).mockReturnValue({ mutate: vi.fn(), isPending: false } as never);
    vi.mocked(useGetRelatedSuggestions).mockReturnValue({
      data: {
        product: { ...phone, category: 'Electronique' },
        isAutomobile: false,
        suggestions: [
          {
            id: 9,
            uid: 'P-glass',
            title: 'Screen Protector for Nothing Phone 4a Pro',
            coverImage: null,
            actualPrice: 5000,
            matchedTerms: ['nothing', 'phone'],
            score: 10,
            suggestedRelationType: 'accessories',
            alreadyRelated: false,
          },
        ],
      },
      isLoading: false,
      isError: false,
    } as never);
    vi.mocked(useGetAutomobileSuggestions).mockReturnValue({
      data: { product: { ...mats, category: 'Automobile' }, automobiles: [] },
      isLoading: false,
      isError: false,
    } as never);
  });

  it('lists the linked products with their relation', () => {
    renderModal(phone);

    expect(screen.getByText('relations_title')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'relations_tab_linked:2' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('MAKAVO Case for Nothing Phone 4a Pro')).toBeInTheDocument();
    expect(screen.getByText('related_type_accessories')).toBeInTheDocument();
    expect(screen.getByText('related_type_complementary')).toBeInTheDocument();
    expect(vi.mocked(useGetProductRelations)).toHaveBeenCalledWith('P-phone');
  });

  it('removes a relation and refreshes the lists', () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    renderModal(phone);

    fireEvent.click(screen.getByRole('button', { name: 'relations_remove:Nothing Ear (3)' }));

    expect(removeRelated).toHaveBeenCalledWith({ uid: 'P-phone', relatedUid: 'P-ear' }, expect.any(Object));
    removeRelated.mock.calls[0][1].onSuccess();
    expect(toast.success).toHaveBeenCalledWith('relations_toast_removed');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [GET_PRODUCT_RELATIONS_QUERY_KEY] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [GET_RELATED_SUGGESTIONS_QUERY_KEY] });
  });

  it('reports a failed removal', () => {
    renderModal(phone);

    fireEvent.click(screen.getByRole('button', { name: 'relations_remove:Nothing Ear (3)' }));
    removeRelated.mock.calls[0][1].onError();

    expect(toast.error).toHaveBeenCalledWith('relations_toast_remove_error');
  });

  it('adds relations from the Add tab, then returns to the linked list', () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    renderModal(phone);

    fireEvent.click(screen.getByRole('tab', { name: 'relations_tab_add' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Screen Protector for Nothing Phone 4a Pro' }));
    fireEvent.click(screen.getByRole('button', { name: /related_add_selected/ }));

    expect(addRelated).toHaveBeenCalledWith(
      { uid: 'P-phone', items: [{ uid: 'P-glass', relationType: 'accessories' }] },
      expect.any(Object),
    );
    act(() => addRelated.mock.calls[0][1].onSuccess());
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [GET_PRODUCT_RELATIONS_QUERY_KEY] });
    expect(screen.getByRole('tab', { name: 'relations_tab_linked:2' })).toHaveAttribute('aria-selected', 'true');
  });

  it('can still be closed after relations were added', () => {
    // The real mutation is still pending when onSuccess switches back to the linked tab.
    let addPending = false;
    vi.mocked(useAddRelatedProducts).mockImplementation(() => ({ mutate: addRelated, isPending: addPending }) as never);
    const onClose = vi.fn();
    // A new element each time, so rerender() really re-renders with the new pending state.
    const ui = (): React.JSX.Element => (
      <QueryClientProvider client={queryClient}>
        <ManageRelationsModal product={{ ...phone }} onClose={onClose} />
      </QueryClientProvider>
    );
    const { rerender } = render(ui());

    fireEvent.click(screen.getByRole('tab', { name: 'relations_tab_add' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Screen Protector for Nothing Phone 4a Pro' }));
    fireEvent.click(screen.getByRole('button', { name: /related_add_selected/ }));
    addPending = true;
    rerender(ui());
    act(() => addRelated.mock.calls[0][1].onSuccess());

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalled();
  });

  it('goes back from the Add tab without saving', () => {
    renderModal(phone);

    fireEvent.click(screen.getByRole('tab', { name: 'relations_tab_add' }));
    fireEvent.click(screen.getByRole('button', { name: 'relations_back' }));

    expect(addRelated).not.toHaveBeenCalled();
    expect(screen.getByText('Nothing Ear (3)')).toBeInTheDocument();
  });

  it('manages compatible vehicles for an Automobile-category product', () => {
    mockRelations(MATS_RELATIONS);
    renderModal(mats);

    expect(screen.getByText('relations_title_vehicles')).toBeInTheDocument();
    expect(screen.getByText('Mazda Mazda6 2015')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'relations_remove:Mazda Mazda6 2015' }));
    expect(removeCar).toHaveBeenCalledWith({ uid: 'P-mats', automobileId: 4 }, expect.any(Object));

    fireEvent.click(screen.getByRole('tab', { name: 'relations_tab_add' }));
    expect(screen.getByRole('searchbox', { name: 'compatible_search_placeholder' })).toBeInTheDocument();
    expect(vi.mocked(useGetAutomobileSuggestions)).toHaveBeenCalledWith('P-mats', '');
    expect(vi.mocked(useGetRelatedSuggestions)).not.toHaveBeenCalled();
  });

  it('says when nothing is linked yet', () => {
    mockRelations({ ...PHONE_RELATIONS, related: [] });
    renderModal(phone);

    expect(screen.getByText('relations_empty')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'relations_tab_linked:0' })).toBeInTheDocument();
  });

  it('is closed without a product', () => {
    renderModal(null);

    expect(screen.queryByText('relations_title')).not.toBeInTheDocument();
  });
});
