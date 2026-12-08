import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ProductCollection } from '@/types/collection';
import { CollectionFormModal } from './CollectionFormModal';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/collection/upload-collection-image', () => ({ uploadCollectionImage: vi.fn() }));

const GIFT: ProductCollection = {
  id: 4,
  slug: 'pour-elle',
  type: 'gift',
  title: 'Pour elle',
  description: null,
  imageUrl: null,
  color: '#004AC6',
  isActive: true,
  displayOnHomePage: false,
  clickCount: 0,
  productCount: 3,
  createdAt: '',
  updatedAt: '',
};

describe('CollectionFormModal', () => {
  it('creates a standard collection unless the gift type is picked', () => {
    const onSave = vi.fn();
    render(<CollectionFormModal onClose={vi.fn()} onSave={onSave} initialData={null} />);

    expect(screen.getByRole('radio', { name: 'collection_type_standard' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: 'collection_type_gift' }));
    expect(screen.getByRole('radio', { name: 'collection_type_gift' })).toHaveAttribute('aria-checked', 'true');

    fireEvent.change(screen.getByLabelText('collection_field_title'), { target: { value: 'Pour lui' } });
    fireEvent.submit(screen.getByLabelText('collection_field_title').closest('form') as HTMLFormElement);

    return vi.waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ type: 'gift', title: 'Pour lui' })));
  });

  it('keeps the type of the edited collection and shows its link', () => {
    render(<CollectionFormModal onClose={vi.fn()} onSave={vi.fn()} initialData={GIFT} />);

    expect(screen.getByRole('radio', { name: 'collection_type_gift' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('pour-elle')).toBeInTheDocument();
  });
});
