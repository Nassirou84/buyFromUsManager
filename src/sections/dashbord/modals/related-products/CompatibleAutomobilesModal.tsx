import React, { useEffect, useState } from 'react';
import { useDebounce } from 'use-debounce';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { type AutomobileSuggestion, useGetAutomobileSuggestions } from '@/api/product/get-automobile-suggestions';
import { useAddCarCompatibilities } from '@/api/product/add-car-compatibilities';
import {
  AddedHeader,
  type AddedProduct,
  DIALOG_CONTENT_CLASS,
  FollowUpFooter,
  SearchBox,
  SelectableRow,
  StatusMessage,
} from './shared';

type AutomobileFields = Pick<AutomobileSuggestion, 'brand' | 'model' | 'year' | 'trim' | 'bodyStyle' | 'engineType' | 'transmissionType'>;

export const automobileLabel = (a: AutomobileFields): string =>
  [a.brand, a.model, a.year].filter((part) => part !== null && part !== '').join(' ');

export const automobileDetails = (a: AutomobileFields): string =>
  [a.trim, a.bodyStyle, a.engineType, a.transmissionType].filter(Boolean).join(' · ');

interface CompatibleAutomobilesPickerProps {
  productUid: string;
  onSaved: () => void;
  onCancel: () => void;
  /** Label of the cancel button; defaults to "Skip". */
  cancelLabel?: string;
  /** Reports while a save is running, so the surrounding dialog can refuse to close. */
  onBusyChange?: (busy: boolean) => void;
}

interface CompatibleAutomobilesModalProps {
  /** The product just published; null when closed. */
  product: AddedProduct | null;
  onClose: () => void;
}

// Automobile-category follow-up: instead of related products, the admin picks the vehicles the
// product fits. Vehicles named in the title (model, or brand + year) are flagged "Suggested".
export const CompatibleAutomobilesPicker: React.FC<CompatibleAutomobilesPickerProps> = ({
  productUid,
  onSaved,
  onCancel,
  cancelLabel,
  onBusyChange,
}) => {
  const { t } = useLocales();
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebounce(search.trim(), 400);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const { data, isLoading, isError } = useGetAutomobileSuggestions(productUid, debouncedSearch);
  const { mutate: addCompatibilities, isPending } = useAddCarCompatibilities();

  useEffect(() => {
    setSearch('');
    setSelected(new Set());
  }, [productUid]);

  useEffect(() => onBusyChange?.(isPending), [isPending, onBusyChange]);
  // The picker can unmount while its save is still pending (the manager switches back to its
  // list on success): release the dialog, or it would refuse to close from then on.
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  const automobiles = data?.automobiles ?? [];
  const suggestedIds = automobiles.filter((a) => a.suggested && !a.alreadyLinked).map((a) => a.id);
  const allSuggestedSelected = suggestedIds.length > 0 && suggestedIds.every((id) => selected.has(id));

  const toggle = (id: number): void =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectSuggested = (): void => setSelected((prev) => new Set([...prev, ...suggestedIds]));

  const handleSubmit = (): void => {
    if (selected.size === 0) return;
    addCompatibilities(
      { uid: productUid, automobileIds: [...selected] },
      {
        onSuccess: () => {
          toast.success(t('compatible_toast_added', { count: selected.size }));
          onSaved();
        },
        onError: () => {
          toast.error(t('compatible_toast_error'));
        },
      },
    );
  };

  return (
    <>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex-1">
            <SearchBox value={search} placeholder={t('compatible_search_placeholder')} onChange={setSearch} />
          </div>
          {suggestedIds.length > 0 && (
            <button
              type="button"
              onClick={selectSuggested}
              disabled={allSuggestedSelected}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 text-[12.5px] font-semibold rounded-lg border border-[#c3c6d7] dark:border-slate-700 text-[#004ac6] dark:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
            >
              <Icon name="auto_awesome" className="text-[16px]" />
              {t('compatible_select_suggested', { count: suggestedIds.length })}
            </button>
          )}
        </div>

        <div className="flex-1 min-h-[160px] overflow-y-auto flex flex-col gap-1.5 -mx-1 px-1">
          {isLoading ? (
            <StatusMessage icon="progress_activity" spin>
              {t('compatible_loading')}
            </StatusMessage>
          ) : isError ? (
            <StatusMessage icon="error">{t('compatible_load_error')}</StatusMessage>
          ) : automobiles.length === 0 ? (
            <StatusMessage icon="electric_car">
              {debouncedSearch ? t('compatible_no_results') : t('compatible_empty')}
            </StatusMessage>
          ) : (
            automobiles.map((a) => (
              <SelectableRow
                key={a.id}
                label={automobileLabel(a)}
                checked={selected.has(a.id)}
                disabled={a.alreadyLinked}
                onToggle={() => toggle(a.id)}
              >
                <span className="w-9 h-9 rounded-md bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-300 flex items-center justify-center shrink-0">
                  <Icon name="electric_car" className="text-[18px]" />
                </span>
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white">{automobileLabel(a)}</span>
                    {a.alreadyLinked ? (
                      <span className="px-1.5 py-px rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-semibold">
                        {t('related_already_linked')}
                      </span>
                    ) : (
                      a.suggested && (
                        <span className="px-1.5 py-px rounded bg-[#dce9ff] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300 text-[10.5px] font-semibold">
                          {t('compatible_suggested')}
                        </span>
                      )
                    )}
                  </span>
                  {automobileDetails(a) && (
                    <span className="text-[11.5px] text-[#565e74] dark:text-slate-400 truncate">{automobileDetails(a)}</span>
                  )}
                </span>
              </SelectableRow>
            ))
          )}
        </div>

        <FollowUpFooter
          submitLabel={t('compatible_add_selected', { count: selected.size })}
          canSubmit={selected.size > 0}
          isSubmitting={isPending}
          skipLabel={cancelLabel}
          onSkip={onCancel}
          onSubmit={handleSubmit}
        />
    </>
  );
};

export const CompatibleAutomobilesModal: React.FC<CompatibleAutomobilesModalProps> = ({ product, onClose }) => {
  const { t } = useLocales();
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={product !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className={DIALOG_CONTENT_CLASS}>
        <AddedHeader title={product?.title ?? ''} question={t('compatible_question')} />
        {product && (
          <CompatibleAutomobilesPicker
            key={product.uid}
            productUid={product.uid}
            onSaved={onClose}
            onCancel={onClose}
            onBusyChange={setBusy}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
