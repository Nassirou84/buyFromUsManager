import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HelperMenu } from './HelperMenu';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));

describe('HelperMenu', () => {
  it('opens a menu with image generation and runs it on select', () => {
    const onImageGeneration = vi.fn();
    render(<HelperMenu onImageGeneration={onImageGeneration} />);

    // Radix opens its menu on pointer down / keyboard, not on click.
    fireEvent.keyDown(screen.getByRole('button', { name: 'helper' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'helper_image_generation_ai' }));

    expect(onImageGeneration).toHaveBeenCalledTimes(1);
  });
});
