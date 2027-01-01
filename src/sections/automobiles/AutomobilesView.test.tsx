import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as AutomobileApi from '@/api/automobile/automobiles';
import type { Automobile, AutomobileFilters, AutomobilePayload } from '@/api/automobile/automobiles';
import { AutomobilesView } from './AutomobilesView';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueriesData: vi.fn() }),
}));

// useSearchParams re-reads the URL after each history change, as Next does.
const listeners = new Set<() => void>();
vi.mock('next/navigation', async () => {
  const React = await import('react');
  return {
    useSearchParams: () => {
      const [, rerender] = React.useReducer((n: number) => n + 1, 0);
      React.useEffect(() => {
        listeners.add(rerender);
        return () => {
          listeners.delete(rerender);
        };
      }, []);
      return new URLSearchParams(window.location.search);
    },
  };
});
const realPushState = window.history.pushState.bind(window.history);
vi.spyOn(window.history, 'pushState').mockImplementation((...args: Parameters<History['pushState']>) => {
  realPushState(...args);
  listeners.forEach((l) => l());
});

const corolla: Automobile = {
  id: 1,
  automobileType: 'car',
  brand: 'Toyota',
  model: 'Corolla',
  year: 2020,
  trim: 'LE',
  engineType: '1.8L',
  transmissionType: null,
  bodyStyle: 'Sedan',
  imageUrl: 'https://cdn.test/corolla.webp',
  productCount: 3,
};

const uploadAutomobileImage = vi.fn<(file: File) => Promise<string>>();

const getAutomobiles = vi.fn<(filters: AutomobileFilters) => unknown>();
const save = vi.fn<(vars: { id?: number; data: AutomobilePayload }, options: { onSuccess: (a: Automobile) => void }) => void>();
const remove = vi.fn<(id: number, options: { onSuccess: () => void }) => void>();
vi.mock('@/api/automobile/automobiles', async (importOriginal) => ({
  ...(await importOriginal<typeof AutomobileApi>()),
  useGetAutomobiles: (filters: AutomobileFilters) => getAutomobiles(filters),
  useSaveAutomobile: () => ({ mutate: save, isPending: false }),
  useDeleteAutomobile: () => ({ mutate: remove, isPending: false }),
  uploadAutomobileImage: (file: File) => uploadAutomobileImage(file),
}));
URL.createObjectURL = vi.fn(() => 'blob:preview');
URL.revokeObjectURL = vi.fn();

describe('AutomobilesView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/dashboard/automobiles');
    getAutomobiles.mockReturnValue({
      data: { items: [corolla], total: 1, page: 1, pageSize: 20 },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    });
  });

  it('lists the vehicles with their details and linked products', () => {
    render(<AutomobilesView />);

    const row = screen.getByText('Toyota Corolla').closest('tr') as HTMLElement;
    expect(within(row).getByText('automobile_type_car')).toBeInTheDocument();
    expect(within(row).getByText('2020')).toBeInTheDocument();
    expect(within(row).getByText('LE · 1.8L · Sedan')).toBeInTheDocument();
    expect(within(row).getByText('3')).toBeInTheDocument();
    expect(within(row).getByRole('img', { name: 'Toyota Corolla' })).toHaveAttribute('src', 'https://cdn.test/corolla.webp');
  });

  it('keeps the type filter in the URL and asks for that type', async () => {
    render(<AutomobilesView />);

    fireEvent.click(screen.getByRole('button', { name: 'automobile_type_motorcycle' }));

    expect(window.location.search).toBe('?type=motorcycle');
    await waitFor(() => expect(getAutomobiles).toHaveBeenLastCalledWith({ page: 1, q: '', type: 'motorcycle' }));
  });

  it('adds a vehicle from the form', () => {
    render(<AutomobilesView />);

    fireEvent.click(screen.getByRole('button', { name: 'automobile_add' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('radio', { name: 'automobile_type_van' }));
    fireEvent.change(within(dialog).getByLabelText('automobile_field_brand'), { target: { value: ' Ford ' } });
    fireEvent.change(within(dialog).getByLabelText('automobile_field_model'), { target: { value: 'Transit' } });
    fireEvent.change(within(dialog).getByLabelText('automobile_field_year'), { target: { value: '2019' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'automobile_add' }));

    expect(save).toHaveBeenCalledWith(
      {
        id: undefined,
        data: {
          automobileType: 'van',
          brand: 'Ford',
          model: 'Transit',
          year: 2019,
          trim: null,
          engineType: null,
          transmissionType: null,
          bodyStyle: null,
          imageUrl: null,
        },
      },
      expect.any(Object),
    );
    act(() => save.mock.calls[0][1].onSuccess({ ...corolla, id: 2, brand: 'Ford', model: 'Transit' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('edits a vehicle and refuses a year out of range', () => {
    render(<AutomobilesView />);

    fireEvent.click(screen.getByRole('button', { name: 'automobile_edit_aria:Toyota Corolla' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('automobile_field_brand')).toHaveValue('Toyota');
    const year = within(dialog).getByLabelText('automobile_field_year');
    const submit = within(dialog).getByRole('button', { name: 'automobile_save' });

    fireEvent.change(year, { target: { value: '1800' } });
    expect(submit).toBeDisabled();

    fireEvent.change(year, { target: { value: '2021' } });
    fireEvent.click(submit);
    expect(save).toHaveBeenCalledWith({ id: 1, data: expect.objectContaining({ year: 2021, trim: 'LE' }) as AutomobilePayload }, expect.any(Object));
  });

  it('warns about linked products before deleting', () => {
    render(<AutomobilesView />);

    fireEvent.click(screen.getByRole('button', { name: 'automobile_delete_aria:Toyota Corolla' }));
    expect(screen.getByText('automobile_delete_message_linked:3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'automobile_delete' }));

    expect(remove).toHaveBeenCalledWith(1, expect.any(Object));
  });

  it('uploads a picked picture on save, and can remove the current one', async () => {
    uploadAutomobileImage.mockResolvedValue('https://cdn.test/new.webp');
    render(<AutomobilesView />);

    fireEvent.click(screen.getByRole('button', { name: 'automobile_edit_aria:Toyota Corolla' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('img', { name: 'automobile_image_preview' })).toHaveAttribute('src', 'https://cdn.test/corolla.webp');

    const file = new File(['x'], 'car.png', { type: 'image/png' });
    fireEvent.change(within(dialog).getByTestId('automobile-image-input'), { target: { files: [file] } });
    await waitFor(() => expect(within(dialog).getByRole('img', { name: 'automobile_image_preview' })).toHaveAttribute('src', 'blob:preview'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'automobile_save' }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(uploadAutomobileImage).toHaveBeenCalledWith(file);
    expect(save.mock.calls[0][0].data.imageUrl).toBe('https://cdn.test/new.webp');

    // Removing the picture saves without one, and nothing is uploaded.
    act(() => save.mock.calls[0][1].onSuccess(corolla));
    uploadAutomobileImage.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'automobile_edit_aria:Toyota Corolla' }));
    fireEvent.click(screen.getByRole('button', { name: 'automobile_image_remove' }));
    fireEvent.click(screen.getByRole('button', { name: 'automobile_save' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[1][0].data.imageUrl).toBeNull();
    expect(uploadAutomobileImage).not.toHaveBeenCalled();
  });

  it('refuses a file that is not an image or is too large', () => {
    render(<AutomobilesView />);
    fireEvent.click(screen.getByRole('button', { name: 'automobile_add' }));
    const input = screen.getByTestId('automobile-image-input');

    fireEvent.change(input, { target: { files: [new File(['x'], 'notes.pdf', { type: 'application/pdf' })] } });
    const big = new File(['x'], 'big.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    fireEvent.change(input, { target: { files: [big] } });

    expect(screen.queryByRole('img', { name: 'automobile_image_preview' })).not.toBeInTheDocument();
  });
});
