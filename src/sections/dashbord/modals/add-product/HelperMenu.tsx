import React from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface HelperMenuProps {
  onImageGeneration: () => void;
}

// Floating "Helper" button pinned to the bottom-right of the add-product page (and of the edit-product modal),
// opening a menu of assistant tools.
export const HelperMenu: React.FC<HelperMenuProps> = ({ onImageGeneration }) => {
  const { t } = useLocales();

  return (
    <div className="fixed bottom-6 right-6 z-40">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-2 px-4 py-3 rounded-full bg-[#004ac6] hover:bg-[#003da3] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-[13.5px] font-semibold shadow-lg transition-colors cursor-pointer data-[state=open]:bg-[#003da3] dark:data-[state=open]:bg-blue-500"
          >
            <Icon name="help_outline" className="text-[20px]" />
            <span>{t('helper')}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="end"
          sideOffset={8}
          className="min-w-[220px] p-1.5 rounded-xl border-[#e5eeff] dark:border-slate-700 bg-white dark:bg-[#131b2e]"
        >
          <DropdownMenuItem
            onSelect={onImageGeneration}
            className="gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer text-[13px] font-medium text-[#0b1c30] dark:text-white focus:bg-[#eff4ff] dark:focus:bg-slate-800"
          >
            <Icon name="image" className="text-[18px] text-[#004ac6] dark:text-blue-300" />
            <span>{t('helper_image_generation_ai')}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
