import React, { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Check, Copy, ExternalLink, FileText, Film, ImageIcon, LoaderCircle, Upload, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import useLocales from '@/locales/use-locales';
import {
  RESOURCE_ACCEPT,
  RESOURCE_MAX_BYTES,
  RESOURCE_PURPOSES,
  RESOURCE_TYPES,
  type ResourcePurpose,
  type ResourceType,
  type UploadedResource,
  type UploadResourceError,
  useUploadResource,
} from '@/api/resource/upload-resource';

interface ResourceUploaderModalProps {
  open: boolean;
  onClose: () => void;
}

const TYPE_ICONS: Record<ResourceType, React.ElementType> = { image: ImageIcon, video: Film, document: FileText };

/** Backend error codes that have their own message; anything else gets the generic one. */
const ERROR_KEYS: Record<string, string> = {
  file_too_large: 'resource_error_too_large',
  unsupported_file_type: 'resource_error_unsupported',
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
};

const chipClass = (active: boolean): string =>
  `flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-[12.5px] font-semibold transition-colors cursor-pointer ${
    active
      ? 'border-[#004ac6] bg-[#eff4ff] text-[#004ac6] dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-300'
      : 'border-[#dce9ff] text-[#434655] hover:border-[#004ac6]/40 dark:border-slate-700 dark:text-slate-300 dark:hover:border-blue-400/40'
  }`;

const labelClass = 'text-[12px] font-bold text-[#0b1c30] dark:text-white';

/**
 * Uploads an image, video or document for a campaign, a banner, customer support or anything else to the
 * bucket, then shows its full public link to copy.
 */
export const ResourceUploaderModal: React.FC<ResourceUploaderModalProps> = ({ open, onClose }) => {
  const { t } = useLocales();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<ResourceType>('image');
  const [purpose, setPurpose] = useState<ResourcePurpose | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UploadedResource | null>(null);
  const [copied, setCopied] = useState(false);
  const { mutate, isPending } = useUploadResource();

  const reset = (): void => {
    setFile(null);
    setPurpose(null);
    setProgress(0);
    setResult(null);
    setCopied(false);
  };

  const handleClose = (): void => {
    if (isPending) return;
    reset();
    setType('image');
    onClose();
  };

  const pickFile = (picked: File | undefined): void => {
    if (!picked) return;
    if (picked.size > RESOURCE_MAX_BYTES[type]) {
      toast.error(t('resource_error_too_large', { max: formatBytes(RESOURCE_MAX_BYTES[type]) }));
      return;
    }
    setFile(picked);
  };

  const changeType = (next: ResourceType): void => {
    if (next === type) return;
    setType(next);
    // A file picked for another type would be refused anyway.
    setFile(null);
  };

  const handleUpload = (): void => {
    if (!file || !purpose) return;
    setProgress(0);
    mutate(
      { file, type, purpose, onProgress: setProgress },
      {
        onSuccess: (uploaded) => {
          setResult(uploaded);
          toast.success(t('resource_uploaded'));
        },
        onError: (error: UploadResourceError) => {
          const key = (error?.error && ERROR_KEYS[error.error]) || 'resource_error_generic';
          toast.error(t(key, { max: formatBytes(error?.maxBytes ?? RESOURCE_MAX_BYTES[type]) }));
        },
      },
    );
  };

  const copyLink = async (): Promise<void> => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.url);
      setCopied(true);
      toast.success(t('resource_link_copied'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('resource_copy_failed'));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && handleClose()}>
      <DialogContent className="max-w-lg w-[calc(100vw-24px)] max-h-[90vh] overflow-y-auto flex flex-col gap-5 bg-white dark:bg-[#131b2e] border-[#dce9ff] dark:border-slate-800 p-5 sm:p-6">
        <div className="flex flex-col gap-1 pr-6">
          <DialogTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white">{t('resource_uploader')}</DialogTitle>
          <DialogDescription className="text-[12.5px] text-[#565e74] dark:text-slate-400">{t('resource_uploader_desc')}</DialogDescription>
        </div>

        {result ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
              <span className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Check size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#0b1c30] dark:text-white truncate">{result.name}</p>
                <p className="text-[11.5px] text-[#565e74] dark:text-slate-400">
                  {t(`resource_type_${result.type}`)} · {t(`resource_purpose_${result.purpose}`)} · {formatBytes(result.size)}
                </p>
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>{t('resource_link')}</span>
              <div className="flex items-stretch gap-2">
                <input
                  readOnly
                  value={result.url}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label={t('resource_link')}
                  className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#f8f9ff] dark:bg-slate-800 border border-[#dce9ff] dark:border-slate-700 text-[12px] text-[#0b1c30] dark:text-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="px-3 h-9 rounded-lg bg-[#004ac6] hover:bg-[#003ea8] text-white text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {t(copied ? 'resource_copied' : 'resource_copy_link')}
                </button>
              </div>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href={result.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#004ac6] dark:text-blue-400 hover:underline"
              >
                <ExternalLink size={14} />
                {t('resource_open')}
              </a>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={reset}
                  className="px-3.5 h-9 rounded-lg border border-[#dce9ff] dark:border-slate-700 text-[12.5px] font-semibold text-[#434655] dark:text-slate-300 hover:bg-[#eff4ff] dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t('resource_upload_another')}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-3.5 h-9 rounded-lg bg-[#0b1c30] dark:bg-white text-white dark:text-[#0b1c30] text-[12.5px] font-semibold cursor-pointer"
                >
                  {t('resource_done')}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <fieldset className="flex flex-col gap-1.5" disabled={isPending}>
              <legend className={`${labelClass} mb-1.5`}>{t('resource_type')}</legend>
              <div className="grid grid-cols-3 gap-2">
                {RESOURCE_TYPES.map((value) => {
                  const TypeIcon = TYPE_ICONS[value];
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={type === value}
                      onClick={() => changeType(value)}
                      className={chipClass(type === value)}
                    >
                      <TypeIcon size={16} />
                      {t(`resource_type_${value}`)}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="flex flex-col gap-1.5" disabled={isPending}>
              <legend className={`${labelClass} mb-1.5`}>{t('resource_purpose')}</legend>
              <div className="grid grid-cols-2 gap-2">
                {RESOURCE_PURPOSES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={purpose === value}
                    onClick={() => setPurpose(value)}
                    className={chipClass(purpose === value)}
                  >
                    {t(`resource_purpose_${value}`)}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="flex flex-col gap-1.5">
              <span className={labelClass}>{t('resource_file')}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept={RESOURCE_ACCEPT[type]}
                className="hidden"
                data-testid="resource-file-input"
                onChange={(e) => {
                  pickFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              {file ? (
                <div className="flex items-center gap-3 p-3 rounded-xl border border-[#dce9ff] dark:border-slate-700 bg-[#f8f9ff] dark:bg-slate-800/60">
                  {React.createElement(TYPE_ICONS[type], { size: 20, className: 'text-[#004ac6] dark:text-blue-400 shrink-0' })}
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[#0b1c30] dark:text-white truncate">{file.name}</p>
                    <p className="text-[11.5px] text-[#565e74] dark:text-slate-400">{formatBytes(file.size)}</p>
                  </div>
                  {!isPending && (
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      aria-label={t('resource_remove_file')}
                      className="w-7 h-7 rounded-full hover:bg-[#dce9ff] dark:hover:bg-slate-700 text-[#565e74] dark:text-slate-300 flex items-center justify-center cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    pickFile(e.dataTransfer.files?.[0]);
                  }}
                  className="w-full py-7 rounded-xl border-2 border-dashed border-[#c3c6d7] dark:border-slate-600 hover:border-[#004ac6] dark:hover:border-blue-400 bg-[#f8f9ff] dark:bg-slate-800/40 flex flex-col items-center gap-1.5 text-[#565e74] dark:text-slate-400 transition-colors cursor-pointer"
                >
                  <Upload size={22} className="text-[#004ac6] dark:text-blue-400" />
                  <span className="text-[12.5px] font-semibold text-[#0b1c30] dark:text-white">{t('resource_choose_file')}</span>
                  <span className="text-[11px]">
                    {t(`resource_formats_${type}`)} · {t('resource_max_size', { max: formatBytes(RESOURCE_MAX_BYTES[type]) })}
                  </span>
                </button>
              )}
            </div>

            {isPending && (
              <div className="flex flex-col gap-1" role="status" aria-label={t('resource_uploading')}>
                <div className="h-1.5 rounded-full bg-[#eff4ff] dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-[#004ac6] dark:bg-blue-400 transition-all" style={{ width: `${progress}%` }} />
                </div>
                <span className="text-[11px] text-[#565e74] dark:text-slate-400 tabular-nums">
                  {t('resource_uploading')} {progress}%
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleClose}
                disabled={isPending}
                className="px-3.5 h-9 rounded-lg border border-[#dce9ff] dark:border-slate-700 text-[12.5px] font-semibold text-[#434655] dark:text-slate-300 hover:bg-[#eff4ff] dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleUpload}
                disabled={!file || !purpose || isPending}
                className="px-4 h-9 rounded-lg bg-[#004ac6] hover:bg-[#003ea8] text-white text-[12.5px] font-semibold flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isPending ? <LoaderCircle size={15} className="animate-spin" /> : <Upload size={15} />}
                {t('resource_upload')}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ResourceUploaderModal;
