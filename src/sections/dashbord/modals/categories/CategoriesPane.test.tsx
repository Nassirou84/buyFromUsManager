import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Category } from '@/types/category';
import { CategoriesPane } from './CategoriesPane';
import { AddSubcategoryForm } from './AddSubcategoryForm';
import { AVAILABLE_ICONS } from './constants';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string) => key }),
}));
vi.mock('@iconify/react', () => ({ Icon: () => null }));

const category = (overrides: Partial<Category> = {}): Category => ({
  '@id': '/api/categories/1',
  '@type': 'Category',
  id: 1,
  title: 'Men Fashion',
  icon: AVAILABLE_ICONS[0],
  description: 'Old text',
  productLength: 0,
  createdAt: '',
  subcategories: [],
  ...overrides,
});

const renderPane = (
  editingId: number | null,
  handlers: Partial<React.ComponentProps<typeof CategoriesPane>> = {},
): ReturnType<typeof render> =>
  render(
    <CategoriesPane
      categories={[category()]}
      totalCount={1}
      selectedCategoryId={1}
      search=""
      onSearchChange={vi.fn()}
      isAdding={false}
      onToggleAdding={vi.fn()}
      onSelect={vi.fn()}
      onAdd={vi.fn()}
      editingId={editingId}
      onStartEdit={vi.fn()}
      onSaveEdit={vi.fn()}
      onCancelEdit={vi.fn()}
      onDelete={vi.fn()}
      {...handlers}
    />,
  );

describe('Categories modal', () => {
  it('opens the edit form from the category row without selecting it', () => {
    const onStartEdit = vi.fn();
    const onSelect = vi.fn();
    renderPane(null, { onStartEdit, onSelect });

    fireEvent.click(screen.getByTitle('editCategory'));

    expect(onStartEdit).toHaveBeenCalledWith(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('edits the title, description and icon of a category', () => {
    const onSaveEdit = vi.fn();
    renderPane(1, { onSaveEdit });

    // The form must keep its full height inside the scrolling list.
    expect(screen.getByTestId('category-edit-form')).toHaveClass('shrink-0');

    const title = screen.getByLabelText('categoryNamePlaceholder');
    expect(title).toHaveValue('Men Fashion');
    expect(screen.getByLabelText('shortDescriptionOptional')).toHaveValue('Old text');
    expect(screen.getByRole('button', { name: AVAILABLE_ICONS[0] })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(title, { target: { value: "  Men's Fashion " } });
    fireEvent.change(screen.getByLabelText('shortDescriptionOptional'), { target: { value: 'New text' } });
    fireEvent.click(screen.getByRole('button', { name: AVAILABLE_ICONS[1] }));
    fireEvent.click(screen.getByRole('button', { name: 'save_changes' }));

    expect(onSaveEdit).toHaveBeenCalledWith(1, { name: "Men's Fashion", description: 'New text', icon: AVAILABLE_ICONS[1] });
  });

  it('keeps an icon that is no longer in the list as the current choice', () => {
    render(
      <CategoriesPane
        categories={[category({ icon: 'legacy_icon' })]}
        selectedCategoryId={1}
        search=""
        onSearchChange={vi.fn()}
        isAdding={false}
        onToggleAdding={vi.fn()}
        onSelect={vi.fn()}
        onAdd={vi.fn()}
        editingId={1}
        onStartEdit={vi.fn()}
        onSaveEdit={vi.fn()}
        onCancelEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'legacy_icon' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('cancels the edit', () => {
    const onCancelEdit = vi.fn();
    renderPane(1, { onCancelEdit });
    const form = screen.getByLabelText('categoryNamePlaceholder').closest('form') as HTMLElement;
    fireEvent.click(within(form).getAllByRole('button', { name: 'cancel' })[0]);
    expect(onCancelEdit).toHaveBeenCalled();
  });

  it('creates a subcategory without a markup field', () => {
    const onSubmit = vi.fn();
    render(<AddSubcategoryForm parentName="Men Fashion" onSubmit={onSubmit} onCancel={vi.fn()} />);

    expect(screen.queryByRole('spinbutton')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('subcategoryNamePlaceholder'), { target: { value: 'Shirts' } });
    fireEvent.click(screen.getByRole('button', { name: /addTo/ }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Shirts', description: '', keywords: [] });
  });
});
