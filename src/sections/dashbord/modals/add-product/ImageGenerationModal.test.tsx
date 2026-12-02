import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { useGenerateImage, type GenerateImageError, type GenerateImageResponse, type GenerateImageVars } from '@/api/product/generate-image';
import { ImageGenerationModal, generatedImageToFile } from './ImageGenerationModal';
import type { ProductImage } from './use-product-form';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, opts?: { count?: number; n?: number }) =>
      opts?.n !== undefined ? `${key}:${opts.n}` : opts?.count !== undefined ? `${key}:${opts.count}` : key,
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/product/generate-image', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useGenerateImage: vi.fn(),
}));

interface MutateCallbacks {
  onSuccess: (data: GenerateImageResponse) => void;
  onError: (error: GenerateImageError) => void;
}
const mutate = vi.fn<(vars: GenerateImageVars, callbacks: MutateCallbacks) => void>();

// 1x1 PNG
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const uploaded = new File(['x'], 'mine.png', { type: 'image/png' });
const IMAGES: ProductImage[] = [
  { url: 'https://m.media-amazon.com/images/I/cover.jpg' },
  { url: 'blob:http://localhost/upload-1', file: uploaded },
  { url: 'https://m.media-amazon.com/images/I/side.jpg' },
];

const renderModal = (
  props: Partial<React.ComponentProps<typeof ImageGenerationModal>> = {},
): { onAddImages: ReturnType<typeof vi.fn>; onClose: ReturnType<typeof vi.fn> } => {
  const onAddImages = vi.fn();
  const onClose = vi.fn();
  render(
    <ImageGenerationModal
      open
      onClose={onClose}
      productImages={IMAGES}
      productTitle="Nothing Phone 4a Pro"
      onAddImages={onAddImages}
      {...props}
    />,
  );
  return { onAddImages, onClose };
};

const typePrompt = (text: string): void => {
  fireEvent.change(screen.getByLabelText('image_gen_prompt_label'), { target: { value: text } });
};

describe('ImageGenerationModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGenerateImage).mockReturnValue({ mutate, isPending: false } as never);
    URL.createObjectURL = vi.fn(() => 'blob:generated');
  });

  it('uses the cover photo as a reference by default', () => {
    renderModal();

    expect(screen.getByRole('checkbox', { name: 'image_gen_reference_n:1' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: 'image_gen_reference_n:2' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('button', { name: 'image_gen_generate' })).toBeDisabled();
  });

  it('sends uploaded references as files and scraped ones as urls, with the aspect ratio', () => {
    renderModal();

    typePrompt('  On a marble table  ');
    fireEvent.click(screen.getByRole('checkbox', { name: 'image_gen_reference_n:2' }));
    fireEvent.click(screen.getByRole('radio', { name: '16:9' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate' }));

    expect(mutate).toHaveBeenCalledWith(
      {
        prompt: 'On a marble table',
        aspectRatio: '16:9',
        files: [uploaded],
        urls: ['https://m.media-amazon.com/images/I/cover.jpg'],
      },
      expect.any(Object),
    );
  });

  it('adds the selected generated images to the product', () => {
    const { onAddImages, onClose } = renderModal();
    typePrompt('Studio shot');
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate' }));
    act(() =>
      mutate.mock.calls[0][1].onSuccess({
        images: [
          { mimeType: 'image/png', data: PNG },
          { mimeType: 'image/png', data: PNG },
        ],
        text: null,
      }),
    );

    // New results start selected; leave only the second one.
    fireEvent.click(screen.getByRole('checkbox', { name: 'image_gen_result_n:1' }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_add_selected:1' }));

    expect(onAddImages).toHaveBeenCalledTimes(1);
    const [added] = onAddImages.mock.calls[0] as [ProductImage[]];
    expect(added).toHaveLength(1);
    expect(added[0].url).toBe('blob:generated');
    expect(added[0].file).toBeInstanceOf(File);
    expect(added[0].file?.type).toBe('image/png');
    expect(toast.success).toHaveBeenCalledWith('image_gen_added:1');
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps earlier results when generating again', () => {
    renderModal();
    typePrompt('Studio shot');
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate' }));
    act(() => mutate.mock.calls[0][1].onSuccess({ images: [{ mimeType: 'image/png', data: PNG }], text: null }));
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate_another' }));
    act(() => mutate.mock.calls[1][1].onSuccess({ images: [{ mimeType: 'image/png', data: PNG }], text: null }));

    expect(screen.getByText('image_gen_results:2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'image_gen_add_selected:2' })).toBeEnabled();
  });

  it("shows the model's message when no image came back", () => {
    renderModal();
    typePrompt('Something odd');
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate' }));
    act(() => mutate.mock.calls[0][1].onError({ error: 'No image was generated', message: 'I cannot draw that.' }));

    expect(screen.getByText('I cannot draw that.')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('image_gen_error');
  });

  it('only offers download while images cannot be added to the product yet', () => {
    renderModal({ onAddImages: undefined, productImages: [] });
    expect(screen.getByText('image_gen_no_references')).toBeInTheDocument();

    typePrompt('Studio shot');
    fireEvent.click(screen.getByRole('button', { name: 'image_gen_generate' }));
    act(() => mutate.mock.calls[0][1].onSuccess({ images: [{ mimeType: 'image/png', data: PNG }], text: null }));

    expect(screen.queryByRole('button', { name: /image_gen_add_selected/ })).not.toBeInTheDocument();
    expect(screen.getByText('image_gen_add_later')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'image_gen_download' })).toBeInTheDocument();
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
