import React, { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatWithCurrency } from '@/utils/lodash';
import { GET_PRODUCT_RELATIONS_QUERY_KEY, useGetProductRelations } from '@/api/product/get-product-relations';
import { GET_RELATED_SUGGESTIONS_QUERY_KEY } from '@/api/product/get-related-suggestions';
import { GET_AUTOMOBILE_SUGGESTIONS_QUERY_KEY } from '@/api/product/get-automobile-suggestions';
import { useRemoveRelatedProduct } from '@/api/product/remove-related-product';
import { useRemoveCarCompatibility } from '@/api/product/remove-car-compatibility';
import { CompatibleAutomobilesPicker, automobileDetails, automobileLabel } from './CompatibleAutomobilesModal';
import { RELATION_LABEL_KEYS, RelatedProductsPicker } from './RelatedProductsModal';
import { type AddedProduct, DIALOG_CONTENT_CLASS, StatusMessage } from './shared';

type Tab = 'linked' | 'add';

interface ManageRelationsModalProps {
  /** The product picked in the catalog; null when closed. */
  product: AddedProduct | null;
  onClose: () => void;
}

const BADGE_CLASS = 'px-1.5 py-px rounded text-[10.5px] font-semibold';

// Catalog relation manager for one product: lists its related products (or, for the Automobile
// category, its compatible vehicles) with a remove button each, and an "Add" tab reusing the
// pickers of the "product added" follow-up.
export const ManageRelationsModal: React.FC<ManageRelationsModalProps> = ({ product, onClose }) => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('linked');
  const [busy, setBusy] = useState(false);

  const { data, isLoading, isError } = useGetProductRelations(product?.uid);
  const { mutate: removeRelated, isPending: isRemovingRelated, variables: removingRelated } = useRemoveRelatedProduct();
  const { mutate: removeCompatibility, isPending: isRemovingCar, variables: removingCar } = useRemoveCarCompatibility();

  useEffect(() => setTab('linked'), [product?.uid]);

  // Relations and the "already linked" flags of the suggestions change together.
  const refresh = useCallback((): void => {
    void queryClient.invalidateQueries({ queryKey: [GET_PRODUCT_RELATIONS_QUERY_KEY] });
    void queryClient.invalidateQueries({ queryKey: [GET_RELATED_SUGGESTIONS_QUERY_KEY] });
    void queryClient.invalidateQueries({ queryKey: [GET_AUTOMOBILE_SUGGESTIONS_QUERY_KEY] });
  }, [queryClient]);

  const isAutomobile = data?.isAutomobile ?? false;
  const linkedCount = isAutomobile ? (data?.automobiles.length ?? 0) : (data?.related.length ?? 0);

  const removeCallbacks = {
    onSuccess: () => {
      toast.success(t('relations_toast_removed'));
      refresh();
    },
    onError: () => {
      toast.error(t('relations_toast_remove_error'));
    },
  };

  const handleSaved = (): void => {
    refresh();
    setTab('linked');
  };

  const tabClass = (active: boolean): string =>
    `px-3 py-1.5 text-[12.5px] font-semibold rounded-md transition-colors cursor-pointer ${
      active
        ? 'bg-white text-[#0b1c30] shadow-xs dark:bg-slate-700 dark:text-white'
        : 'text-[#565e74] hover:text-[#0b1c30] dark:text-slate-400 dark:hover:text-white'
    }`;

  const removeButton = (label: string, pending: boolean, onClick: () => void): React.ReactNode => (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-label={t('relations_remove', { title: label })}
      title={t('relations_remove', { title: label })}
      className="p-2 rounded-lg text-[#ba1a1a] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
    >
      <Icon name={pending ? 'progress_activity' : 'delete'} className={`text-[18px] ${pending ? 'animate-spin' : ''}`} />
    </button>
  );

  const renderLinked = (): React.ReactNode => {
    if (isLoading) {
      return (
        <StatusMessage icon="progress_activity" spin>
          {t('relations_loading')}
        </StatusMessage>
      );
    }
    if (isError || !data || !product) {
      return <StatusMessage icon="error">{t('relations_load_error')}</StatusMessage>;
    }

    if (isAutomobile) {
      if (data.automobiles.length === 0) {
        return <StatusMessage icon="electric_car">{t('relations_empty_vehicles')}</StatusMessage>;
      }
      return data.automobiles.map((a) => (
        <div key={a.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-[#e5eeff] dark:border-slate-700">
          <span className="w-9 h-9 rounded-md bg-[#eff4ff] dark:bg-slate-800 text-[#004ac6] dark:text-blue-300 flex items-center justify-center shrink-0">
            <Icon name="electric_car" className="text-[18px]" />
          </span>
          <span className="flex-1 min-w-0 flex flex-col gap-0.5">
            <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white">{automobileLabel(a)}</span>
            {automobileDetails(a) && (
              <span className="text-[11.5px] text-[#565e74] dark:text-slate-400 truncate">{automobileDetails(a)}</span>
            )}
          </span>
          {removeButton(automobileLabel(a), isRemovingCar && removingCar?.automobileId === a.id, () =>
            removeCompatibility({ uid: product.uid, automobileId: a.id }, removeCallbacks),
          )}
        </div>
      ));
    }

    if (data.related.length === 0) {
      return <StatusMessage icon="link">{t('relations_empty')}</StatusMessage>;
    }
    return data.related.map((r) => (
      <div key={r.uid} className="flex items-center gap-3 p-2.5 rounded-lg border border-[#e5eeff] dark:border-slate-700">
        <span className="w-11 h-11 rounded-md bg-[#eff4ff] dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0">
          {r.coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={r.coverImage} alt="" className="w-full h-full object-cover" />
          ) : (
            <Icon name="image" className="text-[18px] text-[#737686]" />
          )}
        </span>
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white line-clamp-2">{r.title}</span>
          <span className="flex flex-wrap items-center gap-1">
            {r.actualPrice !== null && (
              <span className="text-[12px] font-bold text-[#004ac6] dark:text-blue-400 mr-1">
                {formatWithCurrency(r.actualPrice)}
              </span>
            )}
            <span className={`${BADGE_CLASS} bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300`}>
              {t(RELATION_LABEL_KEYS[r.relationType])}
            </span>
          </span>
        </span>
        {removeButton(r.title, isRemovingRelated && removingRelated?.relatedUid === r.uid, () =>
          removeRelated({ uid: product.uid, relatedUid: r.uid }, removeCallbacks),
        )}
      </div>
    ));
  };

  return (
    <Dialog open={product !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className={DIALOG_CONTENT_CLASS}>
        <DialogHeader className="text-left">
          <div className="flex items-center gap-3 pr-6">
            <span className="flex items-center justify-center w-10 h-10 rounded-full bg-[#eff4ff] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300 shrink-0">
              <Icon name={isAutomobile ? 'electric_car' : 'link'} className="text-[22px]" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white">
                {isAutomobile ? t('relations_title_vehicles') : t('relations_title')}
              </DialogTitle>
              <DialogDescription
                className="text-[12.5px] text-[#565e74] dark:text-slate-400 truncate"
                title={product?.title}
              >
                {product?.title}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div role="tablist" className="flex items-center gap-1 p-1 rounded-lg bg-[#eff4ff] dark:bg-slate-800 self-start">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'linked'}
            onClick={() => setTab('linked')}
            className={tabClass(tab === 'linked')}
          >
            {t('relations_tab_linked', { count: linkedCount })}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'add'}
            disabled={!data}
            onClick={() => setTab('add')}
            className={`${tabClass(tab === 'add')} disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <span className="inline-flex items-center gap-1">
              <Icon name="add" className="text-[15px]" />
              {t('relations_tab_add')}
            </span>
          </button>
        </div>

        {tab === 'linked' || !product || !data ? (
          <div className="flex-1 min-h-[160px] overflow-y-auto flex flex-col gap-1.5 -mx-1 px-1">{renderLinked()}</div>
        ) : isAutomobile ? (
          <CompatibleAutomobilesPicker
            key={product.uid}
            productUid={product.uid}
            onSaved={handleSaved}
            onCancel={() => setTab('linked')}
            cancelLabel={t('relations_back')}
            onBusyChange={setBusy}
          />
        ) : (
          <RelatedProductsPicker
            key={product.uid}
            productUid={product.uid}
            onSaved={handleSaved}
            onCancel={() => setTab('linked')}
            cancelLabel={t('relations_back')}
            onBusyChange={setBusy}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
