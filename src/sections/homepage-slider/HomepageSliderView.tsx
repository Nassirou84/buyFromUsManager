import React, { useState } from 'react';
import useLocales from '@/locales/use-locales';
import { useGetHomeSliders } from '@/api/home-slider/home-sliders';
import { HOME_SLIDER_PLATFORMS, type HomeSliderPlatform } from '@/types/home-slider';
import { HomeSliderEditor } from './HomeSliderEditor';

/**
 * Manager page of the homepage sliders: the storefront's and the mobile app's are set up separately, and both are
 * independent from the banners.
 */
export const HomepageSliderView: React.FC = () => {
  const { t } = useLocales();
  const [platform, setPlatform] = useState<HomeSliderPlatform>('web');
  const { data: sliders = [], isLoading, isError, refetch } = useGetHomeSliders();

  return (
    <div className="flex flex-col w-full">
      <div className="mb-6">
        <div className="text-[11px] font-bold text-[#004ac6] dark:text-blue-400 uppercase tracking-wider mb-1">
          {t('marketing_merchandising')}
        </div>
        <h1 className="text-2xl font-bold text-[#0b1c30] dark:text-white">{t('home_slider_title')}</h1>
        <p className="text-[13px] text-[#565e74] dark:text-slate-400 mt-1">{t('home_slider_subtitle')}</p>
      </div>

      <div role="tablist" aria-label={t('home_slider_platform')} className="flex gap-1 p-1 mb-5 w-fit rounded-xl bg-[#eff4ff] dark:bg-slate-800">
        {HOME_SLIDER_PLATFORMS.map((value) => {
          const isOn = sliders.find((s) => s.platform === value)?.isActive ?? false;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={platform === value}
              onClick={() => setPlatform(value)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer ${
                platform === value
                  ? 'bg-white dark:bg-[#131b2e] text-[#004ac6] dark:text-blue-300 shadow-xs'
                  : 'text-[#565e74] dark:text-slate-400 hover:text-[#0b1c30] dark:hover:text-white'
              }`}
            >
              {t(`home_slider_platform_${value}`)}
              <span className={`w-1.5 h-1.5 rounded-full ${isOn ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-slate-600'}`} title={t(isOn ? 'home_slider_on' : 'home_slider_off')} />
            </button>
          );
        })}
      </div>

      {isLoading && <div className="p-6 text-sm text-[#565e74] dark:text-slate-400">{t('home_slider_loading')}</div>}

      {isError && (
        <div className="p-6 bg-white dark:bg-[#131b2e] rounded-xl border border-[#e5eeff] dark:border-gray-800 flex items-center justify-between gap-4">
          <span className="text-sm text-red-600">{t('home_slider_load_failed')}</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-4 py-2 text-xs font-semibold text-[#004ac6] dark:text-blue-400 hover:bg-[#eff4ff] dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
          >
            {t('home_slider_retry')}
          </button>
        </div>
      )}

      {/* Both stay mounted so each platform keeps its unsaved changes while the other is open; a save resets it. */}
      {sliders.map((s) => (
        <div key={s.platform} role="tabpanel" hidden={s.platform !== platform}>
          <HomeSliderEditor key={s.updatedAt ?? 'new'} slider={s} />
        </div>
      ))}
    </div>
  );
};
