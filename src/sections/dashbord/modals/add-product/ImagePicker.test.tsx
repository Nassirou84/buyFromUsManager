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
    const onPolish = vi.fn();
    const failed = { url: 'blob:failed', file: new File(['x'], 'a.jpg', { type: 'image/jpeg' }) };
    render(<ImagePicker images={[{ url: 'blob:ok' }, failed]} altPrefix="Shirt" onChange={vi.fn()} failedUrls={['blob:failed']} onPolish={onPolish} />);

    const retries = screen.getAllByRole('button', { name: 'image_polish_retry' });
    expect(retries).toHaveLength(1);
    fireEvent.click(retries[0]);
    expect(onPolish).toHaveBeenCalledWith(failed);
  });

  it('polishes one photo with its own button, and marks the ones already polished', () => {
    const onPolish = vi.fn();
    const images = [{ url: 'https://cdn/a.jpg' }, { url: 'blob:polished' }];
    render(<ImagePicker images={images} altPrefix="Shirt" onChange={vi.fn()} polishedUrls={['blob:polished']} onPolish={onPolish} onPolishAll={vi.fn()} />);

    const buttons = screen.getAllByRole('button', { name: 'image_polish' });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(onPolish).toHaveBeenCalledWith(images[0]);
    expect(screen.getByRole('img', { name: 'image_polished' })).toBeInTheDocument();
  });

  it('polishes all the photos not polished or being polished yet', () => {
    const onPolishAll = vi.fn();
    const images = [{ url: 'https://cdn/a.jpg' }, { url: 'blob:polished' }, { url: 'https://cdn/busy.jpg' }, { url: 'https://cdn/b.jpg' }];
    render(
      <ImagePicker
        images={images}
        altPrefix="Shirt"
        onChange={vi.fn()}
        polishedUrls={['blob:polished']}
        polishingUrls={['https://cdn/busy.jpg']}
        onPolish={vi.fn()}
        onPolishAll={onPolishAll}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /image_polish_all/ }));
    expect(onPolishAll).toHaveBeenCalledWith([images[0], images[3]]);
  });

  it('does not polish uploads by itself and has no polish buttons without the handlers', () => {
    const onChange = vi.fn();
    const { container } = render(<ImagePicker images={[{ url: 'https://cdn/a.jpg' }]} altPrefix="Shirt" onChange={onChange} />);
    const file = new File(['x'], 'b.jpg', { type: 'image/jpeg' });
    fireEvent.change(container.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'image_polish' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /image_polish_all/ })).not.toBeInTheDocument();
  });
});
