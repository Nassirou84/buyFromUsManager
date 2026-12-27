'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export type UrlStateValues = Record<string, string>;

export type UrlHistoryMode = 'replace' | 'push';

// Merges `patch` into the current query string without a Next navigation (nothing is refetched by Next).
// 'push' adds a history entry so Back returns to the previous state; 'replace' rewrites the current one.
// A value equal to its default (or empty) is dropped, so the URL only carries what differs from the
// page's defaults. Next.js syncs useSearchParams with history.pushState / replaceState.
export const writeUrlParams = (
  patch: UrlStateValues,
  defaults: UrlStateValues = {},
  mode: UrlHistoryMode = 'push',
): void => {
  const params = new URLSearchParams(window.location.search);
  Object.entries(patch).forEach(([key, value]) => {
    if (value === '' || value === defaults[key]) params.delete(key);
    else params.set(key, value);
  });
  const query = params.toString();
  const next = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
  if (next === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
  // The state must be null: Next ignores (does not sync useSearchParams for) a call whose state carries
  // its own markers (__NA / _N), which is what window.history.state holds. Next adds its state itself.
  if (mode === 'push') window.history.pushState(null, '', next);
  else window.history.replaceState(null, '', next);
};

/**
 * List page state (current page, search, filters) kept in the URL, so a filtered view can be reloaded,
 * shared or linked to. Keys missing from the URL take their value from `defaults`.
 *
 * Every change (page, filter, tab, committed search) adds a history entry, so Back undoes it. The search box
 * only commits once typing pauses, so typing doesn't add one entry per keystroke.
 *
 * Components using it read useSearchParams, so wrap them in <Suspense> (see the Next.js docs).
 */
export function useUrlState<T extends UrlStateValues>(defaults: T): [T, (patch: Partial<T>) => void] {
  const searchParams = useSearchParams();
  // Defaults are fixed for the lifetime of the page.
  const defaultsRef = useRef(defaults);
  const query = searchParams.toString();

  const values = useMemo(() => {
    const current = new URLSearchParams(query);
    const out: UrlStateValues = {};
    Object.entries(defaultsRef.current).forEach(([key, fallback]) => {
      out[key] = current.get(key) ?? fallback;
    });
    return out as T;
  }, [query]);

  const setValues = useCallback((patch: Partial<T>) => {
    writeUrlParams(patch as UrlStateValues, defaultsRef.current, 'push');
  }, []);

  return [values, setValues];
}

/** Reads a 1-based page number from a URL value; anything invalid is page 1. */
export const parsePage = (value: string | undefined): number => {
  const page = Number.parseInt(value ?? '', 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
};

/** Returns `value` when it is one of `allowed`, otherwise `fallback`. */
export const parseOption = <T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/**
 * A search box backed by a URL value: the input updates on every keystroke and the trimmed text is
 * committed (`onCommit`) once typing pauses. A URL change from elsewhere (a link, a reset) refills the box.
 */
export function useUrlSearch(urlValue: string, onCommit: (value: string) => void, delay = 400): [string, (value: string) => void] {
  const [input, setInput] = useState(urlValue);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  // What this box last wrote, so its own commit coming back from the URL never overwrites newer typing.
  const committedRef = useRef(urlValue);

  useEffect(() => {
    const trimmed = input.trim();
    if (trimmed === urlValue) return undefined;
    const timeout = setTimeout(() => {
      committedRef.current = trimmed;
      commitRef.current(trimmed);
    }, delay);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing schedules a commit
  }, [input, delay]);

  useEffect(() => {
    if (urlValue === committedRef.current) return;
    committedRef.current = urlValue;
    setInput(urlValue);
  }, [urlValue]);

  return [input, setInput];
}
