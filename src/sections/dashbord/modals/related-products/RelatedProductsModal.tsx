import React, { useEffect, useState } from 'react';
import { useDebounce } from 'use-debounce';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { formatWithCurrency } from '@/utils/lodash';
import { useGetRelatedSuggestions } from '@/api/product/get-related-suggestions';
import { type RelationType, useAddRelatedProducts } from '@/api/product/add-related-products';
import {
  AddedHeader,
  type AddedProduct,
  DIALOG_CONTENT_CLASS,
  FollowUpFooter,
  SearchBox,
  SelectableRow,
  StatusMessage,
} from './shared';

const RELATION_TYPES: { value: RelationType; labelKey: string }[] = [
  { value: 'accessories', labelKey: 'related_type_accessories' },
  { value: 'main', labelKey: 'related_type_main' },
  { value: 'similar', labelKey: 'related_type_similar' },
  { value: 'complementary', labelKey: 'related_type_complementary' },
];

export const RELATION_LABEL_KEYS = Object.fromEntries(RELATION_TYPES.map((type) => [type.value, type.labelKey])) as Record<
  RelationType,
  string
>;

interface RelatedProductsPickerProps {
  productUid: string;
  onSaved: () => void;
  onCancel: () => void;
  /** Label of the cancel button; defaults to "Skip". */
  cancelLabel?: string;
  /** Reports while a save is running, so the surrounding dialog can refuse to close. */
  onBusyChange?: (busy: boolean) => void;
}

interface RelatedProductsModalProps {
  /** The product just published; null when closed. */
  product: AddedProduct | null;
  onClose: () => void;
}

// Shown right after a product is published: suggests catalog products whose titles match it and
// links the selected ones both ways. Accessories are usually published before their main product,
// so when a phone is added its cases ("compatible with …" the phone) come first, pre-set as
// accessories; each selected row's relation can be changed before saving.
export const RelatedProductsPicker: React.FC<RelatedProductsPickerProps> = ({
  productUid,
  onSaved,
  onCancel,
  cancelLabel,
  onBusyChange,
}) => {
  const { t } = useLocales();
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebounce(search.trim(), 400);
  // uid => relation type. Selection survives searching, so products found by different searches
  // can be linked together.
  const [selected, setSelected] = useState<Map<string, RelationType>>(new Map());

  const { data, isLoading, isError } = useGetRelatedSuggestions(productUid, debouncedSearch);
  const { mutate: addRelated, isPending } = useAddRelatedProducts();

  useEffect(() => {
    setSearch('');
    setSelected(new Map());
  }, [productUid]);

  useEffect(() => onBusyChange?.(isPending), [isPending, onBusyChange]);
  // The picker can unmount while its save is still pending (the manager switches back to its
  // list on success): release the dialog, or it would refuse to close from then on.
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  // A newly ticked row starts with the relation the backend suggested for it.
  const toggle = (uid: string, suggested: RelationType): void =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(uid)) next.delete(uid);
      else next.set(uid, suggested);
      return next;
    });

  const setRelationType = (uid: string, relationType: RelationType): void =>
    setSelected((prev) => new Map(prev).set(uid, relationType));

  const handleSubmit = (): void => {
    if (selected.size === 0) return;
    addRelated(
      {
        uid: productUid,
        items: [...selected].map(([uid, relationType]) => ({
          uid,
          relationType,
        })),
      },
      {
        onSuccess: () => {
          toast.success(t('related_toast_added', { count: selected.size }));
          onSaved();
        },
        onError: () => {
          toast.error(t('related_toast_error'));
        },
      },
    );
  };

  const suggestions = data?.suggestions ?? [];

  return (
    <>

        <SearchBox value={search} placeholder={t('related_search_placeholder')} onChange={setSearch} />

        <div className="flex-1 min-h-[160px] overflow-y-auto flex flex-col gap-1.5 -mx-1 px-1">
          {isLoading ? (
            <StatusMessage icon="progress_activity" spin>
              {t('related_loading')}
            </StatusMessage>
          ) : isError ? (
            <StatusMessage icon="error">{t('related_load_error')}</StatusMessage>
          ) : suggestions.length === 0 ? (
            <StatusMessage icon="search">
              {debouncedSearch ? t('related_no_results') : t('related_no_suggestions')}
            </StatusMessage>
          ) : (
            suggestions.map((s) => {
              const relationType = selected.get(s.uid);
              return (
                <div key={s.uid} className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                  <div className="flex-1 min-w-0">
                    <SelectableRow
                      label={s.title}
                      checked={relationType !== undefined}
                      disabled={s.alreadyRelated}
                      onToggle={() => toggle(s.uid, s.suggestedRelationType)}
                    >
                      <span className="w-11 h-11 rounded-md bg-[#eff4ff] dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0">
                        {s.coverImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={s.coverImage} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Icon name="image" className="text-[18px] text-[#737686]" />
                        )}
                      </span>
                      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white line-clamp-2">
                          {s.title}
                        </span>
                        <span className="flex flex-wrap items-center gap-1">
                          {s.actualPrice !== null && (
                            <span className="text-[12px] font-bold text-[#004ac6] dark:text-blue-400 mr-1">
                              {formatWithCurrency(s.actualPrice)}
                            </span>
                          )}
                          {s.alreadyRelated ? (
                            <span className="px-1.5 py-px rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-semibold">
                              {t('related_already_linked')}
                            </span>
                          ) : (
                            <>
                              {s.suggestedRelationType !== 'complementary' && (
                                <span className="px-1.5 py-px rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10.5px] font-semibold">
                                  {t(RELATION_LABEL_KEYS[s.suggestedRelationType])}
                                </span>
                              )}
                              {s.matchedTerms.slice(0, 5).map((term) => (
                                <span
                                  key={term}
                                  className="px-1.5 py-px rounded bg-[#dce9ff] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300 text-[10.5px] font-semibold"
                                >
                                  {term}
                                </span>
                              ))}
                            </>
                          )}
                        </span>
                      </span>
                    </SelectableRow>
                  </div>
                  {relationType !== undefined && (
                    <select
                      value={relationType}
                      aria-label={t('related_type_for', { title: s.title })}
                      onChange={(e) => setRelationType(s.uid, e.target.value as RelationType)}
                      className="h-9 sm:w-40 shrink-0 px-2 text-[12.5px] font-semibold rounded-lg border border-[#c3c6d7] dark:border-slate-700 bg-white dark:bg-[#0b1220] text-[#0b1c30] dark:text-white outline-none focus:ring-2 focus:ring-[#004ac6] dark:focus:ring-blue-500 cursor-pointer"
                    >
                      {RELATION_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {t(type.labelKey)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })
          )}
        </div>

        <FollowUpFooter
          submitLabel={t('related_add_selected', { count: selected.size })}
          canSubmit={selected.size > 0}
          isSubmitting={isPending}
          skipLabel={cancelLabel}
          onSkip={onCancel}
          onSubmit={handleSubmit}
        />
    </>
  );
};

export const RelatedProductsModal: React.FC<RelatedProductsModalProps> = ({ product, onClose }) => {
  const { t } = useLocales();
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={product !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className={DIALOG_CONTENT_CLASS}>
        <AddedHeader title={product?.title ?? ''} question={t('related_question')} />
        {product && (
          <RelatedProductsPicker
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
