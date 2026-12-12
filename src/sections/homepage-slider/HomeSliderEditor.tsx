import React, { useState } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { GET_HOME_SLIDERS_QUERY_KEY, type SaveHomeSliderError, useSaveHomeSlider } from '@/api/home-slider/home-sliders';
import {
  HOME_SLIDER_MAX_INTERVAL,
  HOME_SLIDER_MAX_ITEMS,
  HOME_SLIDER_MIN_INTERVAL,
  HOME_SLIDER_MODES,
  type HomeSlider,
  type HomeSliderItem,
  type HomeSliderMode,
} from '@/types/home-slider';
import { ItemThumb, SliderItemPicker } from './SliderItemPicker';
import { moveItem } from './slider-items';

const MODE_ICONS: Record<HomeSliderMode, string> = { products: 'inventory', deals: 'percent', collections: 'style' };

/** Backend refusals with their own message; anything else gets the generic one. */
const ERROR_KEYS: Record<string, string> = {
  items_required: 'home_slider_error_items_required',
  unknown_items: 'home_slider_error_unknown_items',
  too_many_items: 'home_slider_error_too_many',
  title_too_long: 'home_slider_error_title_too_long',
};

interface Draft {
  mode: HomeSliderMode;
  isActive: boolean;
  title: string;
  intervalSeconds: number;
  items: HomeSliderItem[];
}

const toDraft = (slider: HomeSlider): Draft => ({
  mode: slider.mode,
  isActive: slider.isActive,
  title: slider.title ?? '',
  intervalSeconds: slider.intervalSeconds,
  items: slider.items,
});

const sameDraft = (a: Draft, b: Draft): boolean =>
  a.mode === b.mode &&
  a.isActive === b.isActive &&
  a.title.trim() === b.title.trim() &&
  a.intervalSeconds === b.intervalSeconds &&
  a.items.map((i) => i.id).join() === b.items.map((i) => i.id).join();

const labelClass = 'text-[12px] font-bold text-[#0b1c30] dark:text-white';
const cardClass = 'bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-slate-800 p-5 flex flex-col gap-4';

/** The settings of one platform's slider: on/off, showcase mode, heading, timing and the picked items in order. */
export const HomeSliderEditor: React.FC<{ slider: HomeSlider }> = ({ slider }) => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  const saved = toDraft(slider);
  const [draft, setDraft] = useState<Draft>(saved);
  const { mutate: save, isPending } = useSaveHomeSlider();

  const dirty = !sameDraft(draft, saved);
  const full = draft.items.length >= HOME_SLIDER_MAX_ITEMS;
  const update = (patch: Partial<Draft>): void => setDraft((prev) => ({ ...prev, ...patch }));

  const changeMode = (mode: HomeSliderMode): void => {
    if (mode === draft.mode) return;
    // Picked items belong to one kind (products, deals or collections), so they do not carry over.
    update({ mode, items: [] });
  };

  const handleSave = (): void => {
    save(
      {
        platform: slider.platform,
        data: {
          mode: draft.mode,
          isActive: draft.isActive,
          title: draft.title.trim() || null,
          intervalSeconds: draft.intervalSeconds,
          itemIds: draft.items.map((i) => i.id),
        },
      },
      {
        onSuccess: (updated) => {
          queryClient.setQueryData<HomeSlider[]>(GET_HOME_SLIDERS_QUERY_KEY, (prev) =>
            prev?.map((s) => (s.platform === updated.platform ? updated : s)),
          );
          setDraft(toDraft(updated));
          toast.success(t('home_slider_saved'));
        },
        onError: (error: SaveHomeSliderError) => {
          toast.error(t((error?.error && ERROR_KEYS[error.error]) || 'home_slider_error_generic'));
        },
      },
    );
  };

  const hiddenCount = draft.items.filter((i) => !i.visible).length;

  return (
    <div className="flex flex-col gap-4">
      <div className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-[#0b1c30] dark:text-white">{t(`home_slider_platform_${slider.platform}`)}</h2>
            <p className="text-[12px] text-[#565e74] dark:text-slate-400">{t(`home_slider_platform_${slider.platform}_desc`)}</p>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <span className="relative inline-flex items-center">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={draft.isActive}
                onChange={(e) => update({ isActive: e.target.checked })}
                aria-label={t('home_slider_active')}
              />
              <span className="w-9 h-5 bg-gray-300 dark:bg-slate-600 rounded-full peer-checked:bg-[#004ac6] transition-colors" />
              <span className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-4" />
            </span>
            <span className="text-[12.5px] font-semibold text-[#0b1c30] dark:text-white">
              {t(draft.isActive ? 'home_slider_on' : 'home_slider_off')}
            </span>
          </label>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className={`${labelClass} mb-2`}>{t('home_slider_mode')}</legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {HOME_SLIDER_MODES.map((mode) => {
              const active = draft.mode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  aria-label={t(`home_slider_mode_${mode}`)}
                  aria-describedby={`home-slider-${slider.platform}-${mode}-desc`}
                  onClick={() => changeMode(mode)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#004ac6] bg-[#eff4ff] dark:border-blue-400 dark:bg-blue-950/40'
                      : 'border-[#dce9ff] dark:border-slate-700 hover:border-[#004ac6]/40'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#0b1c30] dark:text-white">
                    <Icon name={MODE_ICONS[mode]} className="text-[17px] text-[#004ac6] dark:text-blue-400" />
                    {t(`home_slider_mode_${mode}`)}
                  </span>
                  <span id={`home-slider-${slider.platform}-${mode}-desc`} className="block mt-1 text-[11.5px] text-[#565e74] dark:text-slate-400">
                    {t(`home_slider_mode_${mode}_desc`)}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>{t('home_slider_heading')}</span>
            <input
              value={draft.title}
              maxLength={120}
              onChange={(e) => update({ title: e.target.value })}
              placeholder={t('home_slider_heading_placeholder')}
              className="h-9 px-3 rounded-lg bg-[#f8f9ff] dark:bg-slate-800 border border-[#dce9ff] dark:border-slate-700 text-[12.5px] text-[#0b1c30] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#004ac6]"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>{t('home_slider_interval')}</span>
            <select
              value={draft.intervalSeconds}
              onChange={(e) => update({ intervalSeconds: Number(e.target.value) })}
              className="h-9 px-2 rounded-lg bg-[#f8f9ff] dark:bg-slate-800 border border-[#dce9ff] dark:border-slate-700 text-[12.5px] text-[#0b1c30] dark:text-white"
            >
              {Array.from({ length: HOME_SLIDER_MAX_INTERVAL - HOME_SLIDER_MIN_INTERVAL + 1 }, (_, i) => HOME_SLIDER_MIN_INTERVAL + i).map((s) => (
                <option key={s} value={s}>
                  {t('home_slider_seconds', { count: s })}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className={cardClass}>
          <div className="flex items-center justify-between gap-2">
            <span className={labelClass}>{t('home_slider_slides')}</span>
            <span className="text-[11.5px] text-[#565e74] dark:text-slate-400 tabular-nums">
              {draft.items.length} / {HOME_SLIDER_MAX_ITEMS}
            </span>
          </div>
          {draft.mode === 'deals' && draft.items.length === 0 && (
            <p className="p-3 rounded-lg bg-[#eff4ff] dark:bg-slate-800/60 text-[12px] text-[#434655] dark:text-slate-300">
              {t('home_slider_deals_auto')}
            </p>
          )}
          {draft.mode !== 'deals' && draft.items.length === 0 && (
            <p className="p-3 rounded-lg border border-dashed border-[#c3c6d7] dark:border-slate-600 text-[12px] text-[#565e74] dark:text-slate-400">
              {t(`home_slider_empty_${draft.mode}`)}
            </p>
          )}
          {hiddenCount > 0 && (
            <p className="text-[11.5px] text-amber-700 dark:text-amber-400">{t('home_slider_hidden_count', { count: hiddenCount })}</p>
          )}
          <ol className="flex flex-col gap-2">
            {draft.items.map((item, index) => (
              <li
                key={item.id}
                className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                  item.visible ? 'border-[#e5eeff] dark:border-slate-800' : 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20'
                }`}
              >
                <span className="w-5 text-center text-[11px] font-bold text-[#737686] tabular-nums">{index + 1}</span>
                <ItemThumb item={item} />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-[#0b1c30] dark:text-white truncate">{item.title}</p>
                  {item.hiddenReason && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">{t(`home_slider_hidden_${item.hiddenReason}`)}</p>
                  )}
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => update({ items: moveItem(draft.items, index, -1) })}
                    disabled={index === 0}
                    aria-label={t('home_slider_move_up')}
                    className="w-7 h-7 rounded-md hover:bg-[#eff4ff] dark:hover:bg-slate-800 text-[#565e74] dark:text-slate-300 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <Icon name="arrow_upward" className="text-[15px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ items: moveItem(draft.items, index, 1) })}
                    disabled={index === draft.items.length - 1}
                    aria-label={t('home_slider_move_down')}
                    className="w-7 h-7 rounded-md hover:bg-[#eff4ff] dark:hover:bg-slate-800 text-[#565e74] dark:text-slate-300 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <Icon name="arrow_downward" className="text-[15px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ items: draft.items.filter((i) => i.id !== item.id) })}
                    aria-label={`${t('home_slider_remove')} ${item.title ?? ''}`}
                    className="w-7 h-7 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 flex items-center justify-center cursor-pointer"
                  >
                    <Icon name="close" className="text-[15px]" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className={cardClass}>
          <span className={labelClass}>{t(`home_slider_pick_${draft.mode}`)}</span>
          <SliderItemPicker
            mode={draft.mode}
            pickedIds={draft.items.map((i) => i.id)}
            full={full}
            onAdd={(item) => update({ items: [...draft.items, item] })}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {slider.updatedAt && (
          <span className="mr-auto text-[11.5px] text-[#565e74] dark:text-slate-400">
            {t('home_slider_last_saved', { date: new Date(slider.updatedAt).toLocaleString(), name: slider.updatedBy ?? '—' })}
          </span>
        )}
        <button
          type="button"
          onClick={() => setDraft(saved)}
          disabled={!dirty || isPending}
          className="px-3.5 h-9 rounded-lg border border-[#dce9ff] dark:border-slate-700 text-[12.5px] font-semibold text-[#434655] dark:text-slate-300 hover:bg-[#eff4ff] dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          {t('home_slider_discard')}
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || isPending}
          className="px-4 h-9 rounded-lg bg-[#004ac6] hover:bg-[#003ea8] text-white text-[12.5px] font-semibold flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPending && <Icon name="progress_activity" className="text-[15px] animate-spin" />}
          {t('home_slider_save')}
        </button>
      </div>
    </div>
  );
};
