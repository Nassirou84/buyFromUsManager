import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as resourceApi from '@/api/resource/upload-resource';
import { uploadResource } from '@/api/resource/upload-resource';
import { formatBytes, ResourceUploaderModal } from './ResourceUploaderModal';

vi.mock('@/locales/use-locales', () => ({ default: () => ({ t: (key: string) => key }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/resource/upload-resource', async (importOriginal) => {
  const actual = await importOriginal<typeof resourceApi>();
  const { useMutation } = await import('@tanstack/react-query');
  const uploadResource = vi.fn();
  return {
    ...actual,
    uploadResource,
    useUploadResource: () => useMutation({ mutationFn: uploadResource }),
  };
});

const URL_RESULT = 'https://storage.googleapis.com/bucket/resources/campaign/images/sale-abc.png';

const renderModal = (): void => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <ResourceUploaderModal open onClose={vi.fn()} />
    </QueryClientProvider>,
  );
};

const pick = (file: File): void => {
  fireEvent.change(screen.getByTestId('resource-file-input'), { target: { files: [file] } });
};

describe('ResourceUploaderModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uploads with the chosen type and purpose, then shows the link to copy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    vi.mocked(uploadResource).mockResolvedValue({
      url: URL_RESULT,
      name: 'sale.png',
      type: 'image',
      purpose: 'campaign',
      mimeType: 'image/png',
      size: 2048,
    });
    renderModal();

    const upload = screen.getByRole('button', { name: /resource_upload$/ });
    expect(upload).toBeDisabled();
    pick(new File(['png'], 'sale.png', { type: 'image/png' }));
    expect(upload).toBeDisabled(); // still needs a purpose
    fireEvent.click(screen.getByRole('button', { name: 'resource_purpose_campaign' }));
    fireEvent.click(upload);

    expect(await screen.findByDisplayValue(URL_RESULT)).toBeInTheDocument();
    expect(vi.mocked(uploadResource).mock.calls[0][0]).toMatchObject({ type: 'image', purpose: 'campaign' });

    fireEvent.click(screen.getByRole('button', { name: /resource_copy_link/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(URL_RESULT));
    expect(toast.success).toHaveBeenCalledWith('resource_link_copied');
  });

  it('sends the chosen file type', async () => {
    vi.mocked(uploadResource).mockResolvedValue({
      url: URL_RESULT, name: 'faq.pdf', type: 'document', purpose: 'customer_support', mimeType: 'application/pdf', size: 10,
    });
    renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'resource_type_document' }));
    expect(screen.getByTestId('resource-file-input')).toHaveAttribute('accept', expect.stringContaining('.pdf'));
    pick(new File(['%PDF'], 'faq.pdf', { type: 'application/pdf' }));
    fireEvent.click(screen.getByRole('button', { name: 'resource_purpose_customer_support' }));
    fireEvent.click(screen.getByRole('button', { name: /resource_upload$/ }));

    await screen.findByDisplayValue(URL_RESULT);
    expect(vi.mocked(uploadResource).mock.calls[0][0]).toMatchObject({ type: 'document', purpose: 'customer_support' });
  });

  it('refuses a file over the size limit before uploading', () => {
    renderModal();
    const big = new File(['x'], 'huge.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });

    pick(big);

    expect(toast.error).toHaveBeenCalledWith('resource_error_too_large');
    expect(screen.queryByText('huge.png')).not.toBeInTheDocument();
  });

  it('shows the backend reason when the upload is refused', async () => {
    vi.mocked(uploadResource).mockRejectedValue({ error: 'unsupported_file_type' });
    renderModal();

    pick(new File(['png'], 'clip.png', { type: 'image/png' }));
    fireEvent.click(screen.getByRole('button', { name: 'resource_purpose_banner' }));
    fireEvent.click(screen.getByRole('button', { name: /resource_upload$/ }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('resource_error_unsupported'));
    // The form stays filled so the admin can fix it and retry.
    expect(screen.getByText('clip.png')).toBeInTheDocument();
  });

  it('formats sizes', () => {
    expect(formatBytes(500)).toBe('1 KB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB');
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });
});
