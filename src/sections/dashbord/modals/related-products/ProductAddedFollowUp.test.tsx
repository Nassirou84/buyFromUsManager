import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGetRelatedSuggestions } from '@/api/product/get-related-suggestions';
import { useGetAutomobileSuggestions } from '@/api/product/get-automobile-suggestions';
import { ProductAddedFollowUp } from './ProductAddedFollowUp';
import { isAutomobileCategory } from './shared';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));
vi.mock('use-debounce', () => ({ useDebounce: (value: unknown) => [value] }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/product/get-related-suggestions', () => ({ useGetRelatedSuggestions: vi.fn() }));
vi.mock('@/api/product/get-automobile-suggestions', () => ({ useGetAutomobileSuggestions: vi.fn() }));
vi.mock('@/api/product/add-related-products', () => ({ useAddRelatedProducts: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock('@/api/product/add-car-compatibilities', () => ({ useAddCarCompatibilities: () => ({ mutate: vi.fn(), isPending: false }) }));

describe('ProductAddedFollowUp', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGetRelatedSuggestions).mockReturnValue({ data: undefined, isLoading: true, isError: false } as never);
    vi.mocked(useGetAutomobileSuggestions).mockReturnValue({ data: undefined, isLoading: true, isError: false } as never);
  });

  it('offers related products for a regular product', () => {
    render(<ProductAddedFollowUp product={{ uid: 'P-1', title: 'Phone case', isAutomobile: false }} onDone={vi.fn()} />);

    expect(screen.getByText('related_question')).toBeInTheDocument();
    expect(screen.queryByText('compatible_question')).not.toBeInTheDocument();
    expect(vi.mocked(useGetRelatedSuggestions)).toHaveBeenCalledWith('P-1', '');
    expect(vi.mocked(useGetAutomobileSuggestions)).not.toHaveBeenCalled();
  });

  it('asks for compatible vehicles for an Automobile-category product', () => {
    render(<ProductAddedFollowUp product={{ uid: 'P-2', title: 'Floor mats', isAutomobile: true }} onDone={vi.fn()} />);

    expect(screen.getByText('compatible_question')).toBeInTheDocument();
    expect(screen.queryByText('related_question')).not.toBeInTheDocument();
    expect(vi.mocked(useGetAutomobileSuggestions)).toHaveBeenCalledWith('P-2', '');
    expect(vi.mocked(useGetRelatedSuggestions)).not.toHaveBeenCalled();
  });

  it('shows nothing until a product has been added', () => {
    render(<ProductAddedFollowUp product={null} onDone={vi.fn()} />);

    expect(screen.queryByText('related_question')).not.toBeInTheDocument();
    expect(screen.queryByText('compatible_question')).not.toBeInTheDocument();
  });
});

describe('isAutomobileCategory', () => {
  it.each([
    ['Automobile', true],
    ['  automobiles ', true],
    ['Autos', true],
    ['Électroménager', false],
    ['Electronique', false],
    [undefined, false],
    [null, false],
  ])('%s → %s', (title, expected) => {
    expect(isAutomobileCategory(title)).toBe(expected);
  });
});
