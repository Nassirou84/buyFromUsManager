import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { useGetCategories } from '@/api/categories/get-all-categories';
import {
  generateProductImage,
  type GenerateImageError,
  type GenerateProductImageResponse,
  type GenerateProductImageVars,
} from '@/api/product/generate-image';
import { ImageGenerationModal, generatedImageToFile, styleForShot, withGeneratedImages, type GeneratedImagesResult } from './ImageGenerationModal';
import type { ProductImage } from './use-product-form';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, opts?: { count?: number; n?: number }) =>
      opts?.n !== undefined ? `${key}:${opts.n}` : opts?.count !== undefined ? `${key}:${opts.count}` : key,
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/categories/get-all-categories', () => ({ useGetCategories: vi.fn() }));
vi.mock('@/api/product/generate-image', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  generateProductImage: vi.fn(),
}));

// 1x1 PNG
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const IMAGE = { mimeType: 'image/png', data: PNG };
const COVER = 'https://m.media-amazon.com/images/I/cover.jpg';
const IMAGES: ProductImage[] = [{ url: COVER }, { url: 'https://m.media-amazon.com/images/I/side.jpg' }];

interface Pending {
  vars: GenerateProductImageVars;
  resolve: (value: GenerateProductImageResponse) => void;
  reject: (error: GenerateImageError) => void;
}
let calls: Pending[];

const settle = async (index: number, outcome: 'ok' | 'fail', message: string | null = null): Promise<void> => {
  await act(async () => {
    if (outcome === 'ok') calls[index].resolve({ image: IMAGE, text: null });
    else calls[index].reject({ error: 'No image was generated', message });
  });
};

// Ticks "Polish the main image" unless `polishMain` is false (the panel's own default).
const renderPanel = (
  { polishMain = true, ...props }: Partial<React.ComponentProps<typeof ImageGenerationModal>> & { polishMain?: boolean } = {},
): { onApply: ReturnType<typeof vi.fn>; onClose: ReturnType<typeof vi.fn> } => {
  const onApply = vi.fn();
  const onClose = vi.fn();
  render(
    <ImageGenerationModal
      open
      onClose={onClose}
      productImages={IMAGES}
      productTitle="Nike Air Max 90"
      categoryId={1}
      subCategoryId={11}
      details={[
        { name: 'Weight', value: '300 g' },
        { name: ' ', value: 'ignored' },
      ]}
      onApply={onApply}
      {...props}
    />,
  );
  if (polishMain) fireEvent.click(screen.getByRole('checkbox', { name: /image_gen_polish_main/ }));
  return { onApply, onClose };
};

describe('ImageGenerationModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calls = [];
    vi.mocked(generateProductImage).mockImplementation(
      (vars) => new Promise((resolve, reject) => calls.push({ vars, resolve, reject })),
    );
    vi.mocked(useGetCategories).mockReturnValue({
      data: [
        { id: 1, title: 'Mode', subcategories: [{ id: 11, title: 'Chaussures' }, { id: 12, title: 'Vêtements' }] },
        { id: 2, title: 'Electronique', subcategories: [{ id: 21, title: 'Smartphones' }] },
        { id: 3, title: 'Ordinateur', subcategories: [{ id: 31, title: 'PC & Ultrabooks' }] },
      ],
    } as never);
    URL.createObjectURL = vi.fn(() => 'blob:generated');
    URL.revokeObjectURL = vi.fn();
  });

  it('starts from the cover photo, the product subcategory, worn shots for shoes, 2 showcase images in 4:3', () => {
    renderPanel();

    expect(screen.getByRole('radio', { name: 'image_gen_source_n:1' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('subcategory')).toHaveValue('11');
    expect(screen.getByRole('checkbox', { name: /image_gen_style_studio/ })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: /image_gen_style_lifestyle/ })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: /image_gen_style_worn/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: '2' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: '4:3' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: 'image_gen_generate:3' })).toBeEnabled();
  });

  it('goes back to studio and lifestyle shots outside clothing and shoes', () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('subcategory'), { target: { value: '21' } });

    expect(screen.getByRole('checkbox', { name: /image_gen_style_studio/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: /image_gen_style_in_use/ })).toHaveAttribute('aria-checked', 'false');
  });

  it('polishes the source photo first, then stages the showcase shots from the polished one', async () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('subcategory'), { target: { value: '21' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /image_gen_style_in_use/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /image_gen_style_studio/ }));
    fireEvent.click(screen.getByRole('radio', { name: '4' }));
    fireEvent.change(screen.getByLabelText('image_gen_instructions'), { target: { value: ' warm tones ' } });
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:5' }));

    expect(calls).toHaveLength(1);
    expect(calls[0].vars).toEqual({
      mode: 'polish',
      source: { url: COVER },
      style: undefined,
      aspectRatio: '4:3',
      title: 'Nike Air Max 90',
      category: 'Electronique',
      subcategory: 'Smartphones',
      features: [],
      specs: ['Weight: 300 g'],
    });
    expect(screen.getByText('image_gen_polishing')).toBeInTheDocument();

    await settle(0, 'ok');

    // Styles in the order they were picked: lifestyle (default), then worn.
    expect(calls.slice(1).map((c) => [c.vars.mode, c.vars.style])).toEqual([
      ['showcase', 'lifestyle'],
      ['showcase', 'worn'],
      ['showcase', 'lifestyle'],
      ['showcase', 'worn'],
    ]);
    expect(calls.slice(1).map((c) => c.vars.instructions)).toEqual(Array(4).fill('warm tones'));
    const from = calls[1].vars.source;
    expect('file' in from && from.file.type).toBe('image/png');
    expect(screen.getByRole('checkbox', { name: 'image_gen_main_label' })).toHaveAttribute('aria-checked', 'true');
  });

  it('does not polish the main image until the admin ticks it', async () => {
    const { onApply } = renderPanel({ polishMain: false });
    expect(screen.getByRole('checkbox', { name: /image_gen_polish_main/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:2' }));

    // Only showcase shots, straight from the source photo.
    expect(calls.map((c) => c.vars.mode)).toEqual(['showcase', 'showcase']);
    expect(calls.map((c) => c.vars.source)).toEqual([{ url: COVER }, { url: COVER }]);
    expect(screen.queryByText('image_gen_polishing')).not.toBeInTheDocument();

    await settle(0, 'ok');
    await settle(1, 'ok');
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_add_selected:2' }));

    // The source photo stays on the product.
    const result = onApply.mock.calls[0][0] as GeneratedImagesResult;
    expect(result.main).toBeUndefined();
    expect(result.replaceUrl).toBeUndefined();
    expect(result.showcase).toHaveLength(2);
  });

  it('edits the wallpaper only on top of the polish, and only for the main image', async () => {
    renderPanel({ polishMain: false });
    const wallpaper = screen.getByRole('checkbox', { name: /image_gen_edit_wallpaper/ });
    expect(wallpaper).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox', { name: /image_gen_polish_main/ }));
    expect(wallpaper).toBeEnabled();
    expect(wallpaper).not.toBeChecked();
    fireEvent.click(wallpaper);
    fireEvent.click(screen.getByRole('radio', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:2' }));

    expect(calls[0].vars).toMatchObject({ mode: 'polish', editWallpaper: true });
    await settle(0, 'ok');
    expect(calls[1].vars.mode).toBe('showcase');
    expect(calls[1].vars.editWallpaper).toBeUndefined();
  });

  it('ticks the wallpaper edit by default for a laptop, and lets the admin untick it', async () => {
    renderPanel({ categoryId: 3, subCategoryId: 31 });
    const wallpaper = screen.getByRole('checkbox', { name: /image_gen_edit_wallpaper/ });
    expect(wallpaper).toBeChecked();

    // Not for another subcategory.
    fireEvent.change(screen.getByLabelText('subcategory'), { target: { value: '21' } });
    expect(wallpaper).not.toBeChecked();
    fireEvent.change(screen.getByLabelText('subcategory'), { target: { value: '31' } });
    expect(wallpaper).toBeChecked();

    fireEvent.click(wallpaper);
    expect(wallpaper).not.toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:2' }));
    expect(calls[0].vars.editWallpaper).toBeUndefined();
  });

  it('sends the wallpaper edit for a laptop without the admin ticking it', () => {
    renderPanel({ categoryId: 3, subCategoryId: 31 });
    fireEvent.click(screen.getByRole('radio', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:2' }));

    expect(calls[0].vars).toMatchObject({ mode: 'polish', subcategory: 'PC & Ultrabooks', editWallpaper: true });
  });

  it('unticking the polish turns the wallpaper edit off', () => {
    renderPanel();
    fireEvent.click(screen.getByRole('checkbox', { name: /image_gen_edit_wallpaper/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /image_gen_polish_main/ }));

    expect(screen.getByRole('checkbox', { name: /image_gen_edit_wallpaper/ })).not.toBeChecked();
  });

  it('sends the product details already filled in, so the AI generates the exact product', () => {
    renderPanel({
      productBrand: ' Nike ',
      description: '<p>Running shoe</p>',
      features: ['Air cushioning', '  ', 'Mesh upper', 'F3', 'F4', 'F5', 'F6', 'F7'],
    });
    fireEvent.click(screen.getByRole('button', { name: /image_gen_generate/ }));

    expect(calls[0].vars).toMatchObject({
      brand: 'Nike',
      description: '<p>Running shoe</p>',
      features: ['Air cushioning', 'Mesh upper', 'F3', 'F4', 'F5', 'F6'],
    });
  });

  it('works from an uploaded photo', () => {
    renderPanel({ productImages: [] });
    expect(screen.getByRole('button', { name: 'image_gen_generate:3' })).toBeDisabled();

    const file = new File(['x'], 'shoe.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('image-gen-upload'), { target: { files: [file] } });
    expect(screen.getByRole('radio', { name: 'image_gen_source_uploaded' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:3' }));

    expect(calls[0].vars.source).toEqual({ file });
  });

  it('discards an uploaded photo and goes back to the cover', () => {
    renderPanel();
    const file = new File(['x'], 'shoe.avif', { type: 'image/avif' });
    fireEvent.change(screen.getByTestId('image-gen-upload'), { target: { files: [file] } });

    fireEvent.click(screen.getByRole('button', { name: 'image_gen_remove_source' }));

    expect(screen.queryByRole('radio', { name: 'image_gen_source_uploaded' })).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:generated');
    expect(screen.getByRole('radio', { name: 'image_gen_source_n:1' })).toHaveAttribute('aria-checked', 'true');
  });

  it('takes a product photo out of the choices only', () => {
    const { onApply } = renderPanel();

    // Only the selected photo has a remove button.
    expect(screen.getAllByRole('button', { name: 'image_gen_remove_source' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_remove_source' }));

    expect(screen.getAllByRole('radio', { name: /image_gen_source_n/ })).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'image_gen_source_n:1' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:3' }));
    expect(calls[0].vars.source).toEqual({ url: 'https://m.media-amazon.com/images/I/side.jpg' });
    expect(onApply).not.toHaveBeenCalled();

    // With nothing left there is nothing to generate from.
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_start_over' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_remove_source' }));
    expect(screen.getByRole('button', { name: 'image_gen_generate:3' })).toBeDisabled();
  });

  it('falls back to the original photo when polishing fails, and can retry it', async () => {
    renderPanel();
    fireEvent.click(screen.getByRole('radio', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:2' }));

    await settle(0, 'fail', 'I cannot edit this photo.');

    expect(toast.error).toHaveBeenCalledWith('image_gen_main_error');
    expect(screen.getByText('I cannot edit this photo.')).toBeInTheDocument();
    expect(calls[1].vars.source).toEqual({ url: COVER });

    fireEvent.click(screen.getByRole('button', { name: 'image_gen_retry image_gen_main_label' }));
    expect(calls[2].vars.mode).toBe('polish');
    await settle(2, 'ok');
    expect(screen.getByRole('checkbox', { name: 'image_gen_main_label' })).toBeInTheDocument();
  });

  it('puts the polished photo in place of its source and adds the chosen showcase shots', async () => {
    const { onApply, onClose } = renderPanel();
    fireEvent.change(screen.getByLabelText('subcategory'), { target: { value: '21' } });
    fireEvent.click(screen.getByRole('radio', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:3' }));
    await settle(0, 'ok');
    await settle(1, 'ok');
    await settle(2, 'ok');

    // Leave the lifestyle shot out.
    fireEvent.click(screen.getByRole('checkbox', { name: 'image_gen_style_lifestyle' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_add_selected:2' }));

    const result = onApply.mock.calls[0][0] as GeneratedImagesResult;
    expect(result.replaceUrl).toBe(COVER);
    expect(result.main?.file).toBeInstanceOf(File);
    expect(result.showcase).toHaveLength(1);
    expect(toast.success).toHaveBeenCalledWith('image_gen_added:2');
    expect(onClose).toHaveBeenCalled();
  });

  it('ignores late results after starting over', async () => {
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:3' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_start_over' }));
    await settle(0, 'ok');

    expect(calls).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'image_gen_generate:3' })).toBeInTheDocument();
  });

  it('needs at least one kind of shot', () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('subcategory'), { target: { value: '21' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /image_gen_style_studio/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /image_gen_style_lifestyle/ }));

    expect(screen.getByText('image_gen_pick_style')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'image_gen_generate:3' })).toBeDisabled();
  });

  it('only offers download while images cannot be added to the product yet', async () => {
    renderPanel({ onApply: undefined });
    fireEvent.click(screen.getByRole('radio', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate:2' }));
    await settle(0, 'ok');

    expect(screen.queryByRole('button', { name: /image_gen_add_selected/ })).not.toBeInTheDocument();
    expect(screen.getByText('image_gen_add_later')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'image_gen_download image_gen_main_label' })).toBeInTheDocument();
  });
});

describe('withGeneratedImages', () => {
  const main = { url: 'blob:main' };
  const shot = { url: 'blob:shot' };

  it('puts the polished photo in place of its source, as the cover, and the showcase shots last', () => {
    expect(withGeneratedImages(IMAGES, { main, showcase: [shot], replaceUrl: IMAGES[1].url })).toEqual([main, IMAGES[0], shot]);
  });

  it('keeps every photo when the polished one came from an upload, or only adds showcase shots', () => {
    expect(withGeneratedImages(IMAGES, { main, showcase: [] })).toEqual([main, ...IMAGES]);
    expect(withGeneratedImages(IMAGES, { showcase: [shot] })).toEqual([...IMAGES, shot]);
  });
});

describe('styleForShot', () => {
  it('offers no spec graphic for fashion, and keeps it elsewhere', () => {
    renderPanel();
    expect(screen.queryByRole('checkbox', { name: /image_gen_style_specs/ })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('subcategory'), { target: { value: '21' } });
    expect(screen.getByRole('checkbox', { name: /image_gen_style_specs/ })).toBeInTheDocument();
  });

  it('changes the shot options between fashion and electronics', () => {
    renderPanel();
    const option = (key: string) => screen.queryByRole('checkbox', { name: new RegExp(key) });
    expect(option('image_gen_style_back')).toBeInTheDocument();
    expect(option('image_gen_style_worn')).toBeInTheDocument();
    expect(option('image_gen_style_ports')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('subcategory'), { target: { value: '21' } });
    expect(option('image_gen_style_ports')).toBeInTheDocument();
    expect(option('image_gen_style_in_use')).toBeInTheDocument();
  });

  it('cycles through the chosen styles', () => {
    expect([0, 1, 2, 3].map((i) => styleForShot(['worn', 'specs', 'detail'], i))).toEqual(['worn', 'specs', 'detail', 'worn']);
  });
});

describe('generatedImageToFile', () => {
  it('decodes the base64 data into a typed file', async () => {
    const file = generatedImageToFile({ mimeType: 'image/jpeg', data: btoa('abc') }, 'ai-image');

    expect(file.name).toBe('ai-image.jpg');
    expect(file.type).toBe('image/jpeg');
    expect(await file.text()).toBe('abc');
  });
});
