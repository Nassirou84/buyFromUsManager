import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ImagePicker } from './ImagePicker';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));

describe('ImagePicker', () => {
  it('flags only the photos the AI could not edit', () => {
    const images = [{ url: 'blob:ok' }, { url: 'blob:failed' }];
    render(<ImagePicker images={images} altPrefix="Shirt" onChange={vi.fn()} failedUrls={['blob:failed']} />);

    const badges = screen.getAllByRole('img', { name: 'image_polish_failed' });
    expect(badges).toHaveLength(1);
    expect(badges[0].closest('.relative')?.querySelector('img')).toHaveAttribute('src', 'blob:failed');
  });

  it('retries the AI edit of a flagged photo', () => {
    const onRetry = vi.fn();
    const failed = { url: 'blob:failed', file: new File(['x'], 'a.jpg', { type: 'image/jpeg' }) };
    render(<ImagePicker images={[{ url: 'blob:ok' }, failed]} altPrefix="Shirt" onChange={vi.fn()} failedUrls={['blob:failed']} onRetry={onRetry} />);

    const retries = screen.getAllByRole('button', { name: 'image_polish_retry' });
    expect(retries).toHaveLength(1);
    fireEvent.click(retries[0]);
    expect(onRetry).toHaveBeenCalledWith(failed);
  });
});
