import useLocales from '@/locales/use-locales';
import React, { useState } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { Icon } from '@/components/lucide-icon';
import { COLLECTION_TYPES, type CollectionType, type ProductCollection, type ProductCollectionPayload } from '@/types/collection';
import useGetCollections, { GET_COLLECTIONS_QUERY_KEY } from '@/api/collection/get-collections';
import useSaveCollection from '@/api/collection/save-collection';
import { CollectionFormModal } from './CollectionFormModal';
import { CollectionProductsModal } from './CollectionProductsModal';

/** Manager page of the merchandising collections: create, edit, (de)activate, and manage their products. */
export const CollectionsView: React.FC = () => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  const { data: collections = [], isLoading, isError, refetch } = useGetCollections();
  const { mutate: saveCollection, isPending: isSaving, variables: saving } = useSaveCollection();

  // undefined: form closed; null: creating; a collection: editing it.
  const [editing, setEditing] = useState<ProductCollection | null | undefined>(undefined);
  const [managing, setManaging] = useState<ProductCollection | null>(null);
  const [typeFilter, setTypeFilter] = useState<CollectionType | 'all'>('all');
  const shown = typeFilter === 'all' ? collections : collections.filter((c) => (c.type ?? 'standard') === typeFilter);

  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: GET_COLLECTIONS_QUERY_KEY });
  };

  const handleSave = (data: ProductCollectionPayload): void => {
    const isNew = !editing;
    saveCollection(
      { id: editing?.id, data },
      {
        onSuccess: (saved) => {
          refresh();
          setEditing(undefined);
          toast.success(t(isNew ? 'collection_created' : 'collection_updated', { title: saved.title }));
          // A new collection is empty: go straight to adding its products.
          if (isNew) setManaging(saved);
        },
        onError: () => toast.error(t(isNew ? 'collection_create_failed' : 'collection_update_failed')),
      },
    );
  };

  const handleToggleActive = (collection: ProductCollection): void => {
    saveCollection(
      { id: collection.id, data: { isActive: !collection.isActive } },
      {
        onSuccess: () => {
          refresh();
          toast.success(t(collection.isActive ? 'collection_deactivated' : 'collection_activated', { title: collection.title }));
        },
        onError: () => toast.error(t('collection_update_failed')),
      },
    );
  };

  const handleToggleHomePage = (collection: ProductCollection): void => {
    saveCollection(
      { id: collection.id, data: { displayOnHomePage: !collection.displayOnHomePage } },
      {
        onSuccess: () => {
          refresh();
          toast.success(t(collection.displayOnHomePage ? 'collection_homepage_removed' : 'collection_homepage_added', { title: collection.title }));
        },
        onError: () => toast.error(t('collection_update_failed')),
      },
    );
  };

  return (
    <div className="flex flex-col w-full">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <div className="text-[11px] font-bold text-[#004ac6] dark:text-blue-400 uppercase tracking-wider mb-1">
            {t('marketing_merchandising')}
          </div>
          <h1 className="text-2xl font-bold text-[#0b1c30] dark:text-white">{t('collections_title')}</h1>
          <p className="text-[13px] text-[#565e74] dark:text-slate-400 mt-1">{t('collections_subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(null)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#004ac6] hover:bg-[#2563eb] text-white rounded-lg text-xs font-semibold shadow-xs transition-colors duration-150"
        >
          <Icon name="add" className="text-[18px]" />
          <span>{t('collection_create')}</span>
        </button>
      </div>

      {collections.length > 0 && (
        <div role="tablist" aria-label={t('collection_field_type')} className="flex gap-1 p-1 mb-5 w-fit rounded-xl bg-[#eff4ff] dark:bg-slate-800">
          {(['all', ...COLLECTION_TYPES] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={typeFilter === value}
              onClick={() => setTypeFilter(value)}
              className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors ${
                typeFilter === value
                  ? 'bg-white dark:bg-[#131b2e] text-[#004ac6] dark:text-blue-300 shadow-xs'
                  : 'text-[#565e74] dark:text-slate-400 hover:text-[#0b1c30] dark:hover:text-white'
              }`}
            >
              {t(value === 'all' ? 'collection_filter_all' : `collection_filter_${value}`)}
            </button>
          ))}
        </div>
      )}

      {isLoading && <div className="p-6 text-sm text-[#565e74] dark:text-slate-400">{t('collections_loading')}</div>}

      {isError && (
        <div className="p-6 bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-gray-800 flex items-center justify-between gap-4">
          <span className="text-sm text-red-600">{t('collections_load_failed')}</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-4 py-2 text-xs font-semibold text-[#004ac6] dark:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            {t('collections_retry')}
          </button>
        </div>
      )}

      {!isLoading && !isError && collections.length === 0 && (
        <div className="p-10 bg-white dark:bg-[#131b2e] rounded-xl border border-dashed border-[#c3d5f5] dark:border-gray-700 flex flex-col items-center gap-3 text-center">
          <Icon name="style" className="text-[32px] text-[#737686]" />
          <p className="text-sm text-[#565e74] dark:text-slate-400">{t('collections_empty')}</p>
          <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 bg-[#004ac6] text-white text-xs font-semibold rounded-lg">
            {t('collection_create')}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {!isLoading && !isError && collections.length > 0 && shown.length === 0 && (
          <p className="col-span-full p-6 text-sm text-[#565e74] dark:text-slate-400">{t('collections_none_of_type')}</p>
        )}
        {shown.map((collection) => (
          <article
            key={collection.id}
            className={`bg-white dark:bg-[#131b2e] rounded-xl shadow-xs border border-[#e5eeff] dark:border-gray-800 overflow-hidden flex flex-col hover:shadow-md transition-shadow ${
              collection.isActive ? '' : 'opacity-70'
            }`}
          >
            {/* The image is the collection's icon: a small tile centred on its colour. */}
            <div className="relative h-36 flex items-center justify-center" style={{ backgroundColor: collection.color }}>
              <span className="w-20 h-20 rounded-2xl flex items-center justify-center overflow-hidden">
                {collection.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={collection.imageUrl} alt={collection.title} className="w-full h-full object-contain" />
                ) : (
                  <Icon name="image" className="text-[28px] text-[#737686]" />
                )}
              </span>
              <span className="absolute left-0 bottom-0 h-1.5 w-full" style={{ backgroundColor: collection.color }} />
              <span
                className={`absolute top-3 left-3 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  collection.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {t(collection.isActive ? 'collection_status_active' : 'collection_status_inactive')}
              </span>
              {collection.type === 'gift' && (
                <span className="absolute bottom-4 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-[#0b1c30] shadow-xs">
                  <Icon name="card_giftcard" className="text-[13px]" />
                  {t('collection_type_gift')}
                </span>
              )}
              {collection.displayOnHomePage && (
                <span
                  className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#004ac6] text-white"
                  title={collection.isActive ? undefined : t('collection_homepage_inactive_hint')}
                >
                  <Icon name="home" className="text-[13px]" />
                  {t('collection_homepage_badge')}
                </span>
              )}
            </div>

            <div className="p-4 flex flex-col gap-2 flex-1">
              <div className="flex items-start gap-2">
                <span className="mt-1 w-3 h-3 rounded-full shrink-0 border border-black/10" style={{ backgroundColor: collection.color }} title={collection.color} />
                <h3 className="text-base font-semibold text-[#0b1c30] dark:text-white line-clamp-2">{collection.title}</h3>
              </div>
              {collection.slug && (
                <p className="text-[11px] font-mono text-[#737686] dark:text-slate-500 truncate" title={t('collection_slug')}>/{collection.slug}</p>
              )}
              {collection.description && (
                <p className="text-xs text-[#565e74] dark:text-slate-400 line-clamp-2">{collection.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-semibold text-[#004ac6] dark:text-blue-400">
                  {t('collection_product_count', { count: collection.productCount })}
                </span>
                <span className="inline-flex items-center gap-1 text-[#565e74] dark:text-slate-400 tabular-nums" title={t('stats_views_hint')}>
                  <Icon name="visibility" className="text-[14px]" />
                  {t('stats_views', { count: collection.clickCount ?? 0 })}
                </span>
              </div>

              <div className="mt-auto pt-3 border-t border-[#eff4ff] dark:border-gray-800 flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <span className="relative inline-flex items-center">
                    <input
                      checked={collection.isActive}
                      onChange={() => handleToggleActive(collection)}
                      disabled={isSaving && saving?.id === collection.id}
                      className="sr-only peer"
                      type="checkbox"
                      aria-label={t('collection_active')}
                    />
                    <span className="w-9 h-5 bg-gray-200 dark:bg-gray-700 rounded-full peer peer-checked:after:translate-x-4 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#004ac6]"></span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#565e74] dark:text-slate-400">{t('collection_active')}</span>
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleToggleHomePage(collection)}
                    disabled={isSaving && saving?.id === collection.id}
                    aria-pressed={collection.displayOnHomePage}
                    title={t(collection.displayOnHomePage ? 'collection_homepage_remove' : 'collection_homepage_add')}
                    aria-label={t(collection.displayOnHomePage ? 'collection_homepage_remove' : 'collection_homepage_add')}
                    className={`p-2 rounded-lg transition-colors disabled:opacity-50 ${
                      collection.displayOnHomePage
                        ? 'text-[#004ac6] dark:text-blue-400 bg-[#eff4ff] dark:bg-gray-800'
                        : 'text-gray-400 hover:text-[#004ac6] dark:hover:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-gray-800'
                    }`}
                  >
                    <Icon name="home" className="text-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setManaging(collection)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#004ac6] dark:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-gray-800 rounded-lg transition-colors"
                  >
                    <Icon name="inventory" className="text-[16px]" />
                    {t('collection_manage_products')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(collection)}
                    title={t('collection_edit')}
                    aria-label={t('collection_edit')}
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
        <CollectionFormModal
          key={editing?.id ?? 'new'}
          initialData={editing}
          onClose={() => setEditing(undefined)}
          onSave={handleSave}
          isSaving={isSaving}
        />
      )}

      <CollectionProductsModal collection={managing} onClose={() => setManaging(null)} />
    </div>
  );
};
