'use client';

import React, { Suspense } from 'react';
import { parsePage, useUrlState } from '@/hooks/use-url-state';
import { Star } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import {
  GET_RATINGS_QUERY_KEY,
  RATINGS_PAGE_SIZE,
  type ApiRating,
  type RatingsPage,
  useGetRatings,
} from '@/api/rating/get-ratings';
import { useSetRatingLive } from '@/api/rating/set-rating-live';
import { GET_RATINGS_SUMMARY_QUERY_KEY } from '@/api/rating/get-ratings-summary';
import { ProductThumb, ReturnsPagination } from '@/sections/returns-rmas/components';
import { RatingsSummaryCards } from './RatingsSummaryCards';

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

// Tag codes the storefront sends (ReviewTagPicker); labels live under `ratings_tag_<code>`.
const POSITIVE_TAGS = new Set([
  'great_quality',
  'value_for_money',
  'as_described',
  'durable',
  'easy_to_use',
  'good_design',
  'accurate_size',
  'well_packaged',
  'fast_delivery',
  'would_recommend',
]);
const NEGATIVE_TAGS = new Set([
  'poor_quality',
  'not_as_described',
  'wrong_size',
  'damaged_on_arrival',
  'missing_parts',
  'overpriced',
  'poor_packaging',
  'late_delivery',
]);

const TAG_CLASSES = {
  positive: 'bg-[#dae2fd] dark:bg-blue-950 text-[#004ac6] dark:text-blue-300',
  negative: 'bg-[#ffdad6] dark:bg-red-950/40 text-[#93000a] dark:text-red-300',
  other: 'bg-[#e5eeff] dark:bg-slate-700 text-[#0b1c30] dark:text-white',
};

// Five stars, the first `rate` filled.
const Stars: React.FC<{ rate: number; label: string }> = ({ rate, label }) => (
  <span className="flex items-center gap-0.5" role="img" aria-label={label}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        size={14}
        className={n <= rate ? 'fill-amber-400 text-amber-400' : 'text-[#c3c6d7] dark:text-slate-600'}
      />
    ))}
  </span>
);

interface RatingCardProps {
  rating: ApiRating;
  /** A publish / unpublish call for this rating is in flight. */
  isUpdating: boolean;
  onSetLive: (isLive: boolean) => void;
}

const RatingCard: React.FC<RatingCardProps> = ({ rating, isUpdating, onSetLive }) => {
  const { t } = useLocales();
  const product = rating.productSummary;
  const customer = rating.ratedBySummary;
  const title = product?.title || t('ratings_untitled_product');
  const tags = rating.tags ?? [];
  const images = rating.images ?? [];

  return (
    <div className="flex items-start gap-3.5 p-4 bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-slate-800 shadow-2xs">
      <ProductThumb src={product?.coverImage ?? undefined} alt={title} className="w-14 h-14 rounded-lg" />

      <div className="flex flex-col flex-1 min-w-0 gap-1.5">
        {/* The title shrinks and truncates so the status and action stay on its right. */}
        <div className="flex items-center justify-between gap-2">
          {product?.slug ? (
            <a
              href={`${process.env.NEXT_PUBLIC_STORE_FRONT_URL}/products/${product.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              title={title}
              className="flex-1 min-w-0 text-[14px] text-[#004ac6] dark:text-blue-400 font-bold hover:underline flex items-center gap-1"
            >
              <span className="truncate">{title}</span>
              <Icon name="open_in_new" className="text-[13px] shrink-0" />
            </a>
          ) : (
            <span title={title} className="flex-1 min-w-0 text-[14px] text-[#0b1c30] dark:text-white font-bold truncate">
              {title}
            </span>
          )}
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-1.5 py-0.5 text-[11px] rounded font-semibold whitespace-nowrap ${
                rating.isLive
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  : 'bg-[#ffdbcd] dark:bg-amber-900/40 text-[#943700] dark:text-amber-300'
              }`}
            >
              {t(rating.isLive ? 'ratings_status_live' : 'ratings_status_pending')}
            </span>
            {rating.isLive ? (
              <button
                type="button"
                onClick={() => onSetLive(false)}
                disabled={isUpdating}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-[#c3c6d7] dark:border-slate-600 text-[#0b1c30] dark:text-white hover:bg-[#eff4ff] dark:hover:bg-slate-700 text-[11px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Icon
                  name={isUpdating ? 'progress_activity' : 'visibility_off'}
                  className={`text-[14px] ${isUpdating ? 'animate-spin' : ''}`}
                />
                {t('ratings_unpublish_btn')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSetLive(true)}
                disabled={isUpdating}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2563eb] hover:bg-[#004ac6] text-white text-[11px] font-semibold shadow-2xs transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Icon
                  name={isUpdating ? 'progress_activity' : 'visibility'}
                  className={`text-[14px] ${isUpdating ? 'animate-spin' : ''}`}
                />
                {t('ratings_publish_btn')}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-[12px] text-[#565e74] dark:text-slate-400">
          <Stars rate={rating.rate} label={t('ratings_stars_label', { rate: rating.rate })} />
          <span className="font-semibold text-[#0b1c30] dark:text-white">{rating.rate}/5</span>
          <span>·</span>
          <span>{formatDate(rating.createdAt)}</span>
        </div>

        {rating.content ? (
          <p className="text-[13px] text-[#0b1c30] dark:text-slate-200 whitespace-pre-line break-words">{rating.content}</p>
        ) : (
          <p className="text-[12px] italic text-[#737686]">{t('ratings_no_comment')}</p>
        )}

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              // Unknown codes (or free text from older ratings) are shown as stored.
              const tone = POSITIVE_TAGS.has(tag) ? 'positive' : NEGATIVE_TAGS.has(tag) ? 'negative' : 'other';
              return (
                <span key={tag} className={`px-2 py-0.5 text-[11px] rounded font-medium ${TAG_CLASSES[tone]}`}>
                  {tone === 'other' ? tag : t(`ratings_tag_${tag}`)}
                </span>
              );
            })}
          </div>
        )}

        {images.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {images.map((src, idx) => (
              <a key={src} href={src} target="_blank" rel="noopener noreferrer" title={t('ratings_open_image')}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={t('ratings_image_alt', { index: idx + 1 })}
                  className="w-16 h-16 rounded-md object-cover bg-slate-100 dark:bg-slate-700 hover:opacity-90 transition-opacity"
                />
              </a>
            ))}
          </div>
        )}

        <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#565e74] dark:text-slate-400 pt-1">
          <span className="flex items-center gap-1">
            <Icon name="person" className="text-[13px]" />
            {customer?.fullName || customer?.email || t('ratings_unknown_customer')}
          </span>
          {customer?.fullName && customer.email && <span>{customer.email}</span>}
          {rating.orderUid && (
            <span className="px-1.5 py-0.5 bg-[#dae2fd] dark:bg-slate-700 text-[#131b2e] dark:text-white rounded font-mono">
              {rating.orderUid}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

// Admin list of customer ratings, newest first (sorted by the backend).
const RATINGS_URL_DEFAULTS = { page: '1' };

const RatingsList: React.FC = () => {
  const { t } = useLocales();
  // The current page lives in the URL (?page=2) so it survives a reload and can be shared.
  const [urlState, setUrlState] = useUrlState(RATINGS_URL_DEFAULTS);
  const page = parsePage(urlState.page);
  const setPage = (next: number): void => setUrlState({ page: String(next) });
  const queryClient = useQueryClient();
  const { data, isLoading, isError, isFetching, refetch } = useGetRatings(page);
  const { mutate: setLive, isPending: isSettingLive, variables: settingLiveVars } = useSetRatingLive();
  const ratings = data?.ratings ?? [];
  const totalItems = data?.totalItems ?? 0;

  // Publish (or take offline) one rating. Only applied once the backend accepted it:
  // the cached pages are patched so the card changes at once, then refetched.
  const handleSetLive = (rating: ApiRating, isLive: boolean): void => {
    setLive(
      { uid: rating.uid, isLive },
      {
        onSuccess: (updated) => {
          queryClient.setQueriesData<RatingsPage>({ queryKey: [GET_RATINGS_QUERY_KEY] }, (prev) =>
            prev
              ? {
                  ...prev,
                  ratings: prev.ratings.map((r) => (r.uid === rating.uid ? { ...r, isLive: updated.isLive } : r)),
                }
              : prev,
          );
          void queryClient.invalidateQueries({ queryKey: [GET_RATINGS_QUERY_KEY] });
          // The API dropped its cached summary on publish, so the cards can refresh at once.
          void queryClient.invalidateQueries({ queryKey: GET_RATINGS_SUMMARY_QUERY_KEY });
          toast.success(t(updated.isLive ? 'ratings_toast_published' : 'ratings_toast_unpublished'));
        },
        onError: () => {
          toast.error(t(isLive ? 'ratings_toast_publish_error' : 'ratings_toast_unpublish_error'));
        },
      },
    );
  };

  return (
    <div className="flex flex-col w-full gap-5">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold text-[#0b1c30] dark:text-white tracking-tight">{t('ratings_title')}</h1>
          {!isLoading && (
            <span className="px-2.5 py-1 bg-[#e5eeff] dark:bg-slate-800 rounded-full text-[11px] text-[#0b1c30] dark:text-slate-200 font-medium">
              {t('ratings_count', { count: totalItems })}
            </span>
          )}
          {isFetching && !isLoading && (
            <Icon name="progress_activity" className="text-[16px] text-[#565e74] animate-spin" />
          )}
        </div>
        <p className="text-[13px] text-[#565e74] dark:text-slate-400 max-w-2xl">{t('ratings_desc')}</p>
      </div>

      <RatingsSummaryCards />

      {isLoading ? (
        <div className="p-6 text-sm text-[#565e74] dark:text-slate-400 flex items-center gap-2">
          <Icon name="progress_activity" className="text-[16px] animate-spin" />
          {t('ratings_loading')}
        </div>
      ) : isError ? (
        <div className="p-6 flex items-center gap-4">
          <span className="text-sm text-red-600">{t('ratings_load_failed')}</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-4 py-2 text-xs font-semibold text-[#004ac6] dark:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            {t('ratings_retry')}
          </button>
        </div>
      ) : ratings.length === 0 ? (
        <div className="p-8 text-center text-[#565e74] dark:text-slate-400 flex flex-col items-center gap-2 bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-slate-800">
          <Icon name="stars" className="text-[32px] text-[#2563eb]" />
          <span className="text-xs">{t('ratings_empty')}</span>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {ratings.map((rating) => (
              <RatingCard
                key={rating.id}
                rating={rating}
                isUpdating={isSettingLive && settingLiveVars?.uid === rating.uid}
                onSetLive={(isLive) => handleSetLive(rating, isLive)}
              />
            ))}
          </div>
          <ReturnsPagination
            page={page}
            pageSize={RATINGS_PAGE_SIZE}
            totalItems={totalItems}
            shownCount={ratings.length}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
};

// The list reads its page from the URL (useSearchParams), which Next wants inside Suspense.
export const RatingsView: React.FC = () => (
  <Suspense fallback={null}>
    <RatingsList />
  </Suspense>
);
