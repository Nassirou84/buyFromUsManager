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
    const onRetryImage = vi.fn();
    render(
      <VariantsSection variants={VARIANTS} defaultPrice={10} sourceCost={5} onChange={vi.fn()} failedIds={['v2']} onRetryImage={onRetryImage} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'image_polish_retry' }));
    expect(onRetryImage).toHaveBeenCalledWith('v2');
  });
});
