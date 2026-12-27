import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VariantsSection } from './VariantsSection';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));

const VARIANTS = [
  { id: 'v1', title: 'Red', price: 10, image: 'https://m.media-amazon.com/images/I/red.jpg' },
  { id: 'v2', title: 'Blue', price: 10, image: 'blob:http://localhost/blue' },
];

describe('VariantsSection', () => {
  it('shows a spinner and locks the image while it is being polished', () => {
    render(<VariantsSection variants={VARIANTS} defaultPrice={10} sourceCost={5} onChange={vi.fn()} polishingIds={['v1']} />);

    expect(screen.getAllByRole('status', { name: 'variant_image_polishing' })).toHaveLength(1);
    const uploads = screen.getAllByRole('button', { name: 'upload_variant_image' });
    expect(uploads[0]).toBeDisabled();
    expect(uploads[1]).toBeEnabled();
    // Only the polished (or user-set) image can be removed.
    expect(screen.getAllByRole('button', { name: 'remove_variant_image' })).toHaveLength(1);
  });

  it('flags a variant image the AI could not edit', () => {
    render(<VariantsSection variants={VARIANTS} defaultPrice={10} sourceCost={5} onChange={vi.fn()} failedIds={['v2']} />);

    expect(screen.getAllByRole('img', { name: 'image_polish_failed' })).toHaveLength(1);
  });

  it('retries the AI edit of a flagged variant image', () => {
    const onPolishImage = vi.fn();
    render(
      <VariantsSection variants={VARIANTS} defaultPrice={10} sourceCost={5} onChange={vi.fn()} failedIds={['v2']} onPolishImage={onPolishImage} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'image_polish_retry' }));
    expect(onPolishImage).toHaveBeenCalledWith(VARIANTS[1]);
  });

  it('polishes one variant image with its own button, and marks the ones already polished', () => {
    const onPolishImage = vi.fn();
    render(
      <VariantsSection
        variants={VARIANTS}
        defaultPrice={10}
        sourceCost={5}
        onChange={vi.fn()}
        polishedUrls={[VARIANTS[1].image]}
        onPolishImage={onPolishImage}
        onPolishAll={vi.fn()}
      />,
    );

    const buttons = screen.getAllByRole('button', { name: 'image_polish' });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(onPolishImage).toHaveBeenCalledWith(VARIANTS[0]);
    expect(screen.getByRole('img', { name: 'image_polished' })).toBeInTheDocument();
  });

  it('polishes all the variant images not polished yet, skipping variants without an image', () => {
    const onPolishAll = vi.fn();
    const variants = [...VARIANTS, { id: 'v3', title: 'Green', price: 10, image: '' }];
    render(
      <VariantsSection
        variants={variants}
        defaultPrice={10}
        sourceCost={5}
        onChange={vi.fn()}
        polishedUrls={[VARIANTS[1].image]}
        onPolishImage={vi.fn()}
        onPolishAll={onPolishAll}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /image_polish_all/ }));
    expect(onPolishAll).toHaveBeenCalledWith([VARIANTS[0]]);
  });

  it('removes only the variants without a picture', () => {
    const onChange = vi.fn();
    const variants = [...VARIANTS, { id: 'v3', title: 'Green', price: 10, image: '' }];
    render(<VariantsSection variants={variants} defaultPrice={10} sourceCost={5} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /remove_variants_without_image/ }));
    // Nothing is removed until the admin confirms.
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'remove_variants_without_image_confirm' }));
    expect(onChange).toHaveBeenCalledWith(VARIANTS);
  });

  it('keeps the variants when the removal is cancelled', () => {
    const onChange = vi.fn();
    const variants = [...VARIANTS, { id: 'v3', title: 'Green', price: 10, image: '' }];
    render(<VariantsSection variants={variants} defaultPrice={10} sourceCost={5} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /remove_variants_without_image/ }));
    fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('hides the remove-without-picture button when every variant has a picture', () => {
    render(<VariantsSection variants={VARIANTS} defaultPrice={10} sourceCost={5} onChange={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /remove_variants_without_image/ })).not.toBeInTheDocument();
  });

  it("shows each variant's source cost pointing to its final cost", () => {
    const variants = [{ id: 'v1', title: 'Red', price: 152, image: '', sourcePrice: 100 }];
    render(<VariantsSection variants={variants} defaultPrice={10} sourceCost={5} onChange={vi.fn()} />);

    expect(screen.getByText('variant_source_cost')).toBeInTheDocument();
    expect(screen.getByText('variant_final_cost')).toBeInTheDocument();
  });
});
