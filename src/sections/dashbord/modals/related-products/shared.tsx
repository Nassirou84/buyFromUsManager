import React from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// Category titles (lowercased, accents stripped) that switch the follow-up to vehicle compatibility.
// Mirrors ProductRelationService::AUTOMOBILE_CATEGORY_TITLES on the backend.
const AUTOMOBILE_CATEGORY_TITLES = ['automobile', 'automobiles', 'auto', 'autos'];

export const isAutomobileCategory = (title?: string | null): boolean =>
  !!title &&
  AUTOMOBILE_CATEGORY_TITLES.includes(
    title
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim()
      .toLowerCase(),
  );

export interface AddedProduct {
  uid: string;
  title: string;
}

export const DIALOG_CONTENT_CLASS =
  'max-w-2xl w-[calc(100vw-24px)] max-h-[90vh] flex flex-col gap-4 bg-white dark:bg-[#131b2e] border-[#dce9ff] dark:border-slate-800 p-5 sm:p-6';

/** "Product added" header shared by the related-products and compatible-vehicles modals. */
export const AddedHeader: React.FC<{ title: string; question: string }> = ({ title, question }) => {
  const { t } = useLocales();

  return (
    <DialogHeader className="text-left">
      <div className="flex items-center gap-3 pr-6">
        <span className="flex items-center justify-center w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 shrink-0">
          <Icon name="task_alt" className="text-[22px]" />
        </span>
        <div className="min-w-0">
          <DialogTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white">
            {t('related_added_title')}
          </DialogTitle>
          <p className="text-[12.5px] text-[#565e74] dark:text-slate-400 truncate" title={title}>
            {title}
          </p>
        </div>
      </div>
      <DialogDescription className="text-[13.5px] font-semibold text-[#0b1c30] dark:text-slate-200 pt-2">
        {question}
      </DialogDescription>
    </DialogHeader>
  );
};

export const SearchBox: React.FC<{ value: string; placeholder: string; onChange: (value: string) => void }> = ({
  value,
  placeholder,
  onChange,
}) => (
  <div className="relative">
    <Icon
      name="search"
      className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-[#737686] dark:text-slate-400 pointer-events-none"
    />
    <input
      type="search"
      value={value}
      placeholder={placeholder}
      aria-label={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full h-10 pl-9 pr-3 text-[13px] rounded-lg border border-[#c3c6d7] dark:border-slate-700 bg-white dark:bg-[#0b1220] text-[#0b1c30] dark:text-white placeholder:text-[#737686] dark:placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-[#004ac6] dark:focus:ring-blue-500"
    />
  </div>
);

interface SelectableRowProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

/** A row that toggles like a checkbox; disabled rows (already linked) can't be picked again. */
export const SelectableRow: React.FC<SelectableRowProps> = ({ label, checked, disabled = false, onToggle, children }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onToggle}
    className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
      checked
        ? 'border-[#2563eb] bg-[#eff4ff] dark:border-blue-500 dark:bg-slate-800'
        : 'border-[#e5eeff] hover:bg-[#f8f9ff] dark:border-slate-700 dark:hover:bg-slate-800/60'
    }`}
  >
    <span
      className={`flex items-center justify-center w-[18px] h-[18px] rounded border shrink-0 ${
        checked || disabled
          ? 'bg-[#2563eb] border-[#2563eb] text-white dark:bg-blue-500 dark:border-blue-500'
          : 'border-[#c3c6d7] dark:border-slate-600'
      }`}
    >
      {(checked || disabled) && <Icon name="check" className="text-[13px]" />}
    </span>
    {children}
  </button>
);

export const StatusMessage: React.FC<{ icon: string; spin?: boolean; children: React.ReactNode }> = ({
  icon,
  spin = false,
  children,
}) => (
  <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-[13px] text-[#565e74] dark:text-slate-400">
    <Icon name={icon} className={`text-[22px] ${spin ? 'animate-spin' : ''}`} />
    <span>{children}</span>
  </div>
);

interface FooterProps {
  submitLabel: string;
  /** Defaults to "Skip". */
  skipLabel?: string;
  isSubmitting: boolean;
  canSubmit: boolean;
  onSkip: () => void;
  onSubmit: () => void;
}

export const FollowUpFooter: React.FC<FooterProps> = ({ submitLabel, skipLabel, isSubmitting, canSubmit, onSkip, onSubmit }) => {
  const { t } = useLocales();

  return (
    <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#f0f4ff] dark:border-slate-800">
      <button
        type="button"
        onClick={onSkip}
        disabled={isSubmitting}
        className="px-4 py-2 text-[13px] font-semibold rounded-lg border border-[#c3c6d7] dark:border-slate-700 text-[#0b1c30] dark:text-slate-200 hover:bg-[#f8f9ff] dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
      >
        {skipLabel ?? t('related_skip')}
      </button>
      <button
        type="button"
        onClick={onSubmit}
        disabled={!canSubmit || isSubmitting}
        aria-busy={isSubmitting}
        className="px-4 py-2 bg-[#004ac6] hover:bg-[#003ea8] text-white text-[13px] font-semibold rounded-lg shadow-sm transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <Icon
          name={isSubmitting ? 'progress_activity' : 'link'}
          className={`text-[16px] ${isSubmitting ? 'animate-spin' : ''}`}
        />
        {submitLabel}
      </button>
    </div>
  );
};
