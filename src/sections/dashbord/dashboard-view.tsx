"use client";
import { CatalogView } from './aside/CatalogView';
import { Suspense, useState } from 'react';
import {
  SCRAPER_CHANNELS,
  MARKUP_RULES
} from './data/mockData';
import { MarkupRule } from './types';

export default function App() {

  const [globalSearch, setGlobalSearch] = useState('');

  const [channels] = useState(SCRAPER_CHANNELS);
  const [markupRules, setMarkupRules] = useState<MarkupRule[]>(MARKUP_RULES);


  // The catalog keeps its page and filters in the URL (useSearchParams), which Next wants inside Suspense.
  return (
    <Suspense fallback={null}>
      <CatalogView
        channels={channels}
        markupRules={markupRules}
        onUpdateRules={setMarkupRules}
        globalSearch={globalSearch}
      />
    </Suspense>
  );
}
