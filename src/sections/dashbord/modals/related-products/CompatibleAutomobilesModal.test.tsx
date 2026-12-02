import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { useGetAutomobileSuggestions, type AutomobileSuggestion } from '@/api/product/get-automobile-suggestions';
import { useAddCarCompatibilities, type AddCarCompatibilitiesVars } from '@/api/product/add-car-compatibilities';
import { CompatibleAutomobilesModal } from './CompatibleAutomobilesModal';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, opts?: { count?: number }) => (opts?.count !== undefined ? `${key}:${opts.count}` : key),
  }),
}));
vi.mock('use-debounce', () => ({ useDebounce: (value: unknown) => [value] }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/product/get-automobile-suggestions', () => ({ useGetAutomobileSuggestions: vi.fn() }));
vi.mock('@/api/product/add-car-compatibilities', () => ({ useAddCarCompatibilities: vi.fn() }));

const car = (id: number, model: string, year: number, extra: Partial<AutomobileSuggestion> = {}): AutomobileSuggestion => ({
  id,
  automobileType: 'car',
  brand: 'Mazda',
  model,
  year,
  trim: 'Grand Touring',
  engineType: '2.5l',
  transmissionType: 'automatic',
  bodyStyle: '4d sedan',
  score: 0,
  suggested: false,
  alreadyLinked: false,
  ...extra,
});

const AUTOMOBILES = [
  car(5, 'Mazda6', 2014, { suggested: true, score: 4 }),
  car(4, 'Mazda6', 2015, { suggested: true, score: 4 }),
  car(3, 'Mazda6', 2016, { suggested: true, score: 4, alreadyLinked: true }),
  car(2, 'Mazda6', 2017, { score: 3 }),
  car(1, 'Mazda3', 2016, { score: 3 }),
];

const product = { uid: 'P-mats', title: 'All-Weather Floor Mats for Mazda 6 2014-2016' };
interface MutateCallbacks {
  onSuccess: () => void;
  onError: () => void;
}
const mutate = vi.fn<(vars: AddCarCompatibilitiesVars, callbacks: MutateCallbacks) => void>();

const submitButton = (): HTMLElement => screen.getByRole('button', { name: /compatible_add_selected/ });

describe('CompatibleAutomobilesModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGetAutomobileSuggestions).mockReturnValue({
      data: { product: { ...product, category: 'Automobile' }, automobiles: AUTOMOBILES },
      isLoading: false,
      isError: false,
    } as never);
    vi.mocked(useAddCarCompatibilities).mockReturnValue({ mutate, isPending: false } as never);
  });

  it('asks which vehicles the product fits and flags the ones named in the title', () => {
    render(<CompatibleAutomobilesModal product={product} onClose={vi.fn()} />);

    expect(screen.getByText('compatible_question')).toBeInTheDocument();
    expect(screen.getAllByText('compatible_suggested')).toHaveLength(2);
    expect(screen.getByRole('checkbox', { name: 'Mazda Mazda6 2016' })).toBeDisabled();
    expect(screen.getAllByText('Grand Touring · 4d sedan · 2.5l · automatic').length).toBe(5);
  });

  it('selects the suggested vehicles in one click and saves them', () => {
    const onClose = vi.fn();
    render(<CompatibleAutomobilesModal product={product} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: /compatible_select_suggested:2/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mazda Mazda6 2017' }));
    expect(submitButton()).toHaveTextContent('compatible_add_selected:3');

    fireEvent.click(submitButton());

    expect(mutate).toHaveBeenCalledWith({ uid: 'P-mats', automobileIds: [5, 4, 2] }, expect.any(Object));
    mutate.mock.calls[0][1].onSuccess();
    expect(toast.success).toHaveBeenCalledWith('compatible_toast_added:3');
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps the modal open when saving fails', () => {
    const onClose = vi.fn();
    render(<CompatibleAutomobilesModal product={product} onClose={onClose} />);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Mazda Mazda3 2016' }));
    fireEvent.click(submitButton());
    mutate.mock.calls[0][1].onError();

    expect(toast.error).toHaveBeenCalledWith('compatible_toast_error');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('can be skipped without saving', () => {
    const onClose = vi.fn();
    render(<CompatibleAutomobilesModal product={product} onClose={onClose} />);

    expect(submitButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'related_skip' }));

    expect(onClose).toHaveBeenCalled();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('searches vehicles by the typed text', () => {
    render(<CompatibleAutomobilesModal product={product} onClose={vi.fn()} />);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'mazda3' } });

    expect(vi.mocked(useGetAutomobileSuggestions)).toHaveBeenLastCalledWith('P-mats', 'mazda3');
  });
});
