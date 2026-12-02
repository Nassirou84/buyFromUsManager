import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { useGetRelatedSuggestions, type RelatedProductSuggestion } from '@/api/product/get-related-suggestions';
import { useAddRelatedProducts, type AddRelatedProductsVars } from '@/api/product/add-related-products';
import { RelatedProductsModal } from './RelatedProductsModal';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, opts?: { count?: number; title?: string }) =>
      opts?.count !== undefined ? `${key}:${opts.count}` : opts?.title !== undefined ? `${key}:${opts.title}` : key,
  }),
}));
vi.mock('@/utils/lodash', () => ({ formatWithCurrency: (value: number) => `${value} XOF` }));
vi.mock('use-debounce', () => ({ useDebounce: (value: unknown) => [value] }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/product/get-related-suggestions', () => ({ useGetRelatedSuggestions: vi.fn() }));
vi.mock('@/api/product/add-related-products', () => ({ useAddRelatedProducts: vi.fn() }));

const suggestion = (uid: string, title: string, extra: Partial<RelatedProductSuggestion> = {}): RelatedProductSuggestion => ({
  id: Number(uid.replace(/\D/g, '')) || 1,
  uid,
  title,
  coverImage: null,
  actualPrice: 15000,
  matchedTerms: ['nothing', 'phone', '4a'],
  score: 9,
  suggestedRelationType: 'complementary',
  alreadyRelated: false,
  ...extra,
});

// The phone is published after its accessories, which the backend suggests as such.
const SUGGESTIONS = [
  suggestion('P-1', 'MAKAVO Case Compatible with Nothing Phone 4a Pro', { suggestedRelationType: 'accessories' }),
  suggestion('P-2', 'Wsaurbnit Case for Nothing Phone 4a Pro', { suggestedRelationType: 'accessories' }),
  suggestion('P-3', 'Screen Protector for Nothing Phone 4a Pro', { suggestedRelationType: 'accessories', alreadyRelated: true }),
  suggestion('P-4', 'Google Pixel 9 Pro Phone Case', { matchedTerms: ['phone', 'pro'] }),
];

const product = { uid: 'P-new', title: 'Nothing Phone 4a Pro 256GB' };

interface MutateCallbacks {
  onSuccess: () => void;
  onError: () => void;
}
const mutate = vi.fn<(vars: AddRelatedProductsVars, callbacks: MutateCallbacks) => void>();

const mockSuggestions = (state: Partial<ReturnType<typeof useGetRelatedSuggestions>>): void => {
  vi.mocked(useGetRelatedSuggestions).mockReturnValue({ data: undefined, isLoading: false, isError: false, ...state } as never);
};

const row = (title: string): HTMLElement => screen.getByRole('checkbox', { name: title });
const relationSelect = (title: string): HTMLElement => screen.getByRole('combobox', { name: `related_type_for:${title}` });
const submitButton = (): HTMLElement => screen.getByRole('button', { name: /related_add_selected/ });

describe('RelatedProductsModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSuggestions({ data: { product: { ...product, category: 'Electronique' }, isAutomobile: false, suggestions: SUGGESTIONS } });
    vi.mocked(useAddRelatedProducts).mockReturnValue({ mutate, isPending: false } as never);
  });

  it('asks whether to add related products and flags the accessories already in the catalog', () => {
    render(<RelatedProductsModal product={product} onClose={vi.fn()} />);

    expect(screen.getByText('related_added_title')).toBeInTheDocument();
    expect(screen.getByText('related_question')).toBeInTheDocument();
    expect(screen.getAllByText('related_type_accessories')).toHaveLength(2);
    expect(screen.getAllByText('15000 XOF')).toHaveLength(4);
    expect(vi.mocked(useGetRelatedSuggestions)).toHaveBeenCalledWith('P-new', '');
  });

  it('cannot re-link a product that is already related', () => {
    render(<RelatedProductsModal product={product} onClose={vi.fn()} />);

    expect(row('Screen Protector for Nothing Phone 4a Pro')).toBeDisabled();
    expect(screen.getByText('related_already_linked')).toBeInTheDocument();
  });

  it('starts each ticked row on its suggested relation, which can be changed before saving', () => {
    const onClose = vi.fn();
    render(<RelatedProductsModal product={product} onClose={onClose} />);

    expect(submitButton()).toBeDisabled();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    fireEvent.click(row('MAKAVO Case Compatible with Nothing Phone 4a Pro'));
    fireEvent.click(row('Wsaurbnit Case for Nothing Phone 4a Pro'));
    fireEvent.click(row('Google Pixel 9 Pro Phone Case'));
    expect(relationSelect('MAKAVO Case Compatible with Nothing Phone 4a Pro')).toHaveValue('accessories');
    expect(relationSelect('Google Pixel 9 Pro Phone Case')).toHaveValue('complementary');

    fireEvent.change(relationSelect('Google Pixel 9 Pro Phone Case'), { target: { value: 'similar' } });
    expect(submitButton()).toHaveTextContent('related_add_selected:3');
    fireEvent.click(submitButton());

    expect(mutate).toHaveBeenCalledWith(
      {
        uid: 'P-new',
        items: [
          { uid: 'P-1', relationType: 'accessories' },
          { uid: 'P-2', relationType: 'accessories' },
          { uid: 'P-4', relationType: 'similar' },
        ],
      },
      expect.any(Object),
    );
    mutate.mock.calls[0][1].onSuccess();
    expect(toast.success).toHaveBeenCalledWith('related_toast_added:3');
    expect(onClose).toHaveBeenCalled();
  });

  it('unticking a row drops it and its relation', () => {
    render(<RelatedProductsModal product={product} onClose={vi.fn()} />);

    fireEvent.click(row('MAKAVO Case Compatible with Nothing Phone 4a Pro'));
    fireEvent.click(row('Wsaurbnit Case for Nothing Phone 4a Pro'));
    fireEvent.click(row('MAKAVO Case Compatible with Nothing Phone 4a Pro'));
    fireEvent.click(submitButton());

    expect(mutate.mock.calls[0][0].items).toEqual([{ uid: 'P-2', relationType: 'accessories' }]);
  });

  it('keeps the modal and the selection open when saving fails', () => {
    const onClose = vi.fn();
    render(<RelatedProductsModal product={product} onClose={onClose} />);

    fireEvent.click(row('MAKAVO Case Compatible with Nothing Phone 4a Pro'));
    fireEvent.click(submitButton());
    mutate.mock.calls[0][1].onError();

    expect(toast.error).toHaveBeenCalledWith('related_toast_error');
    expect(onClose).not.toHaveBeenCalled();
    expect(row('MAKAVO Case Compatible with Nothing Phone 4a Pro')).toHaveAttribute('aria-checked', 'true');
  });

  it('keeps products selected across searches', () => {
    render(<RelatedProductsModal product={product} onClose={vi.fn()} />);
    fireEvent.click(row('MAKAVO Case Compatible with Nothing Phone 4a Pro'));

    mockSuggestions({
      data: {
        product: { ...product, category: 'Electronique' },
        isAutomobile: false,
        suggestions: [suggestion('P-9', 'Nothing Ear (3) Earbuds', { matchedTerms: ['nothing', 'ear'] })],
      },
    });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nothing ear' } });
    expect(vi.mocked(useGetRelatedSuggestions)).toHaveBeenLastCalledWith('P-new', 'nothing ear');

    fireEvent.click(row('Nothing Ear (3) Earbuds'));
    fireEvent.click(submitButton());

    expect(mutate.mock.calls[0][0].items).toEqual([
      { uid: 'P-1', relationType: 'accessories' },
      { uid: 'P-9', relationType: 'complementary' },
    ]);
  });

  it('skipping closes without linking anything', () => {
    const onClose = vi.fn();
    render(<RelatedProductsModal product={product} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'related_skip' }));

    expect(onClose).toHaveBeenCalled();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('says so when nothing in the catalog matches', () => {
    mockSuggestions({ data: { product: { ...product, category: null }, isAutomobile: false, suggestions: [] } });
    render(<RelatedProductsModal product={product} onClose={vi.fn()} />);

    expect(screen.getByText('related_no_suggestions')).toBeInTheDocument();
  });

  it('is closed when no product was just added', () => {
    render(<RelatedProductsModal product={null} onClose={vi.fn()} />);

    expect(screen.queryByText('related_question')).not.toBeInTheDocument();
  });
});
