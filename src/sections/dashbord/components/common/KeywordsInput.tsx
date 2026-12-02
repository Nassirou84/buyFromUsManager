import React, { useId, useState } from 'react';
import { Icon } from '@iconify/react';
import useLocales from '@/locales/use-locales';
import { addKeywords, MAX_KEYWORD_LENGTH, MAX_KEYWORDS, removeKeyword } from '@/sections/dashbord/modals/add-product/keywords';

interface KeywordsInputProps {
  label: string;
  keywords: string[];
  onChange: (keywords: string[]) => void;
  helperText?: string;
  placeholder?: string;
}

/**
 * Keyword (tag) editor: each keyword is a removable chip; Enter, a comma or leaving the field adds what was typed,
 * Backspace in the empty field removes the last one.
 */
export const KeywordsInput: React.FC<KeywordsInputProps> = ({ label, keywords, onChange, helperText, placeholder }) => {
  const { t } = useLocales();
  const inputId = useId();
  const [draft, setDraft] = useState('');
  const full = keywords.length >= MAX_KEYWORDS;

  const commit = (): void => {
    if (!draft.trim()) return;
    onChange(addKeywords(keywords, draft));
    setDraft('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter' || e.key === ',') {
      // Enter must not submit the surrounding form.
      e.preventDefault();
      commit();
    } else if (e.key === 'Backspace' && draft === '' && keywords.length > 0) {
      onChange(keywords.slice(0, -1));
    }
  };

  return (
    <div className="space-y-1 w-full mb-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <label htmlFor={inputId} className="block text-xs font-semibold text-[#434655] dark:text-slate-300 tracking-wide">
          {label}
        </label>
        <span className="text-[11px] text-[#737686] dark:text-slate-400">
          {keywords.length}/{MAX_KEYWORDS}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 min-h-11 px-2 py-1.5 rounded-lg border bg-white border-[#c3c6d7] dark:bg-[#0b1220] dark:border-slate-700 focus-within:ring-2 focus-within:ring-[#004ac6] focus-within:border-[#004ac6] dark:focus-within:ring-blue-500">
        {keywords.map((keyword) => (
          <span
            key={keyword}
            className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-[#dbe1ff] dark:bg-blue-900/60 text-[#004ac6] dark:text-blue-200 text-[12px] font-semibold"
          >
            {keyword}
            <button
              type="button"
              onClick={() => onChange(removeKeyword(keywords, keyword))}
              aria-label={t('remove_keyword', { keyword })}
              title={t('remove_keyword', { keyword })}
              className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-[#004ac6]/15 dark:hover:bg-blue-400/20"
            >
              <Icon icon="material-symbols:close" className="text-[13px]" />
            </button>
          </span>
        ))}
        <input
          id={inputId}
          type="text"
          value={draft}
          disabled={full}
          maxLength={MAX_KEYWORD_LENGTH * 4}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={commit}
          placeholder={full ? t('keywords_full') : (placeholder ?? t('keywords_placeholder'))}
          className="flex-1 min-w-[140px] h-8 px-1.5 bg-transparent outline-none text-[13px] font-semibold text-[#0b1c30] dark:text-white placeholder:text-[#737686] dark:placeholder:text-slate-500 disabled:cursor-not-allowed"
        />
      </div>
      {helperText && <p className="text-xs text-[#737686] dark:text-slate-400 px-1">{helperText}</p>}
    </div>
  );
};
