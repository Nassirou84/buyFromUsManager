import useLocales from '@/locales/use-locales';
import React, { useState } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { Icon } from '@/components/lucide-icon';
import type { DealCampaign, DealCampaignPayload, DealStatus } from '@/types/deal';
import { GET_DEALS_QUERY_KEY, useGetDeals, useSaveDeal } from '@/api/deal/deals';
import { DealFormModal } from './DealFormModal';
import { DealProductsModal } from './DealProductsModal';

const STATUS_CLASS: Record<DealStatus, string> = {
  live: 'bg-emerald-100 text-emerald-800',
  upcoming: 'bg-sky-100 text-sky-800',
  ended: 'bg-gray-200 text-gray-700',
  inactive: 'bg-amber-100 text-amber-800',
};

/** Manager page of the deal campaigns: create, edit, (de)activate, and manage their discounted products. */
export const DealsView: React.FC = () => {
  const { t, currentLang } = useLocales();
  const queryClient = useQueryClient();
  const { data: deals = [], isLoading, isError, refetch } = useGetDeals();
  const { mutate: saveDeal, isPending: isSaving, variables: saving } = useSaveDeal();

  // undefined: form closed; null: creating; a campaign: editing it.
  const [editing, setEditing] = useState<DealCampaign | null | undefined>(undefined);
  const [managing, setManaging] = useState<DealCampaign | null>(null);

  const formatDate = (iso: string): string =>
    new Date(iso).toLocaleString(currentLang?.value ?? 'fr', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: GET_DEALS_QUERY_KEY });
  };

  const saveErrorMessage = (error: unknown): string =>
    (error as { detail?: string })?.detail === 'product_in_another_deal' ? t('deal_error_campaign_overlap') : t('deal_save_failed');

  const handleSave = (data: DealCampaignPayload): void => {
    const isNew = !editing;
    saveDeal(
      { id: editing?.id, data },
      {
        onSuccess: (saved) => {
          refresh();
          setEditing(undefined);
          toast.success(t(isNew ? 'deal_created' : 'deal_updated', { title: saved.title }));
          // A new campaign is empty: go straight to adding its products.
          if (isNew) setManaging(saved);
        },
        onError: (error) => toast.error(saveErrorMessage(error)),
      },
    );
  };

  const handleToggleActive = (deal: DealCampaign): void => {
    saveDeal(
      { id: deal.id, data: { isActive: !deal.isActive } },
      {
        onSuccess: () => {
          refresh();
          toast.success(t(deal.isActive ? 'deal_deactivated' : 'deal_activated', { title: deal.title }));
        },
        onError: (error) => toast.error(saveErrorMessage(error)),
      },
    );
  };

  return (
    <div className="flex flex-col w-full">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <div className="text-[11px] font-bold text-[#004ac6] dark:text-blue-400 uppercase tracking-wider mb-1">{t('marketing_merchandising')}</div>
          <h1 className="text-2xl font-bold text-[#0b1c30] dark:text-white">{t('deals_title')}</h1>
          <p className="text-[13px] text-[#565e74] dark:text-slate-400 mt-1">{t('deals_subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(null)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#004ac6] hover:bg-[#2563eb] text-white rounded-lg text-xs font-semibold shadow-xs transition-colors duration-150"
        >
          <Icon name="add" className="text-[18px]" />
          <span>{t('deal_create')}</span>
        </button>
      </div>

      {isLoading && <div className="p-6 text-sm text-[#565e74] dark:text-slate-400">{t('deals_loading')}</div>}

      {isError && (
        <div className="p-6 bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-gray-800 flex items-center justify-between gap-4">
          <span className="text-sm text-red-600">{t('deals_load_failed')}</span>
          <button type="button" onClick={() => refetch()} className="px-4 py-2 text-xs font-semibold text-[#004ac6] dark:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-gray-800 rounded-lg transition-colors">
            {t('deals_retry')}
          </button>
        </div>
      )}

      {!isLoading && !isError && deals.length === 0 && (
        <div className="p-10 bg-white dark:bg-[#131b2e] rounded-xl border border-dashed border-[#c3d5f5] dark:border-gray-700 flex flex-col items-center gap-3 text-center">
          <Icon name="percent" className="text-[32px] text-[#737686]" />
          <p className="text-sm text-[#565e74] dark:text-slate-400">{t('deals_empty')}</p>
          <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 bg-[#004ac6] text-white text-xs font-semibold rounded-lg">
            {t('deal_create')}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {deals.map((deal) => (
          <article
            key={deal.id}
            className={`bg-white dark:bg-[#131b2e] rounded-xl shadow-xs border border-[#e5eeff] dark:border-gray-800 overflow-hidden flex flex-col hover:shadow-md transition-shadow ${
              deal.status === 'live' || deal.status === 'upcoming' ? '' : 'opacity-75'
            }`}
          >
            <div className="relative h-32" style={{ backgroundColor: deal.imageUrl ? undefined : deal.color }}>
              {deal.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={deal.imageUrl} alt={deal.title} className="w-full h-full object-cover" />
              )}
              <span className="absolute left-0 bottom-0 h-1.5 w-full" style={{ backgroundColor: deal.color }} />
              <span className={`absolute top-3 left-3 px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS_CLASS[deal.status]}`}>{t(`deal_status_${deal.status}`)}</span>
            </div>

            <div className="p-4 flex flex-col gap-2 flex-1">
              <div className="flex items-start gap-2">
                <span className="mt-1 w-3 h-3 rounded-full shrink-0 border border-black/10" style={{ backgroundColor: deal.color }} title={deal.color} />
                <h3 className="text-base font-semibold text-[#0b1c30] dark:text-white line-clamp-2">{deal.title}</h3>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-[#565e74] dark:text-slate-400">
                <Icon name="schedule" className="text-[15px]" />
                {t('deal_period', { start: formatDate(deal.startsAt), end: formatDate(deal.endsAt) })}
              </p>
              {deal.description && <p className="text-xs text-[#565e74] dark:text-slate-400 line-clamp-2">{deal.description}</p>}
              <p className="text-xs font-semibold text-[#004ac6] dark:text-blue-400">{t('deal_product_count', { count: deal.productCount })}</p>
              <dl className="grid grid-cols-4 gap-1 p-2 rounded-lg bg-[#f8f9ff] dark:bg-gray-800/60 text-center">
                {([
                  ['visibility', 'stats_views_label', deal.clickCount, 'stats_views_hint'],
                  ['shopping_bag', 'stats_basket_adds_label', deal.basketAddCount, 'stats_basket_adds_hint'],
                  ['payments', 'stats_purchases_label', deal.purchaseCount, 'stats_purchases_hint'],
                  ['inventory', 'stats_units_sold_label', deal.soldQuantity, 'stats_units_sold_hint'],
                ] as const).map(([icon, label, value, hint]) => (
                  <div key={label} className="flex flex-col items-center gap-0.5" title={t(hint)}>
                    <dt className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#565e74] dark:text-slate-400">
                      <Icon name={icon} className="text-[12px]" />
                      {t(label)}
                    </dt>
                    <dd className="text-sm font-bold tabular-nums text-[#0b1c30] dark:text-white">{value ?? 0}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-auto pt-3 border-t border-[#eff4ff] dark:border-gray-800 flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <span className="relative inline-flex items-center">
                    <input
                      checked={deal.isActive}
                      onChange={() => handleToggleActive(deal)}
                      disabled={isSaving && saving?.id === deal.id}
                      className="sr-only peer"
                      type="checkbox"
                      aria-label={t('deal_active')}
                    />
                    <span className="w-9 h-5 bg-gray-200 dark:bg-gray-700 rounded-full peer peer-checked:after:translate-x-4 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#004ac6]"></span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#565e74] dark:text-slate-400">{t('deal_active')}</span>
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setManaging(deal)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#004ac6] dark:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-gray-800 rounded-lg transition-colors"
                  >
                    <Icon name="percent" className="text-[16px]" />
                    {t('deal_manage_products')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(deal)}
                    title={t('deal_edit')}
                    aria-label={t('deal_edit')}
                    className="p-2 text-gray-400 hover:text-[#004ac6] dark:hover:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-gray-800 rounded-lg transition-colors"
                  >
                    <Icon name="edit" className="text-[18px]" />
                  </button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {editing !== undefined && (
        <DealFormModal key={editing?.id ?? 'new'} initialData={editing} onClose={() => setEditing(undefined)} onSave={handleSave} isSaving={isSaving} />
      )}

      <DealProductsModal deal={managing} onClose={() => setManaging(null)} />
    </div>
  );
};
