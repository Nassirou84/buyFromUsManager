import React from 'react';
import useLocales from '@/locales/use-locales';

interface QuickPolishToggleProps {
  checked: boolean;
  onChange: (quick: boolean) => void;
}

/** Switches the polish buttons from the AI to the server's quick clean-up. */
export const QuickPolishToggle: React.FC<QuickPolishToggleProps> = ({ checked, onChange }) => {
  const { t } = useLocales();
  return (
    <label
      title={t('image_polish_quick_hint')}
      className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#565e74] dark:text-slate-400 cursor-pointer"
    >
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {t('image_polish_quick')}
    </label>
  );
};
