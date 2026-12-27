import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseOption, parsePage, useUrlSearch, useUrlState, writeUrlParams } from './use-url-state';

// Next syncs useSearchParams with history.replaceState; the mock reads the live URL, and tests rerender.
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const DEFAULTS = { page: '1', q: '', status: 'all' };

const Harness: React.FC = () => {
  const [state, setState] = useUrlState(DEFAULTS);
  const [input, setInput] = useUrlSearch(state.q, (q) => setState({ q, page: '1' }));
  return (
    <div>
      <span data-testid="state">{JSON.stringify(state)}</span>
      <input aria-label="search" value={input} onChange={(e) => setInput(e.target.value)} />
      <button type="button" onClick={() => setState({ page: '3' })}>page3</button>
      <button type="button" onClick={() => setState({ status: 'new', page: '1' })}>new</button>
    </div>
  );
};

const state = (): Record<string, string> => JSON.parse(screen.getByTestId('state').textContent ?? '{}') as Record<string, string>;

describe('URL list state', () => {
  beforeEach(() => window.history.replaceState(null, '', '/dashboard/list'));
  afterEach(() => vi.useRealTimers());

  it('reads values from the URL, falling back to the defaults', () => {
    window.history.replaceState(null, '', '/dashboard/list?page=4&q=phone');
    render(<Harness />);
    expect(state()).toEqual({ page: '4', q: 'phone', status: 'all' });
    expect(screen.getByLabelText<HTMLInputElement>('search').value).toBe('phone');
  });

  it('writes changes in place and drops values equal to their default', () => {
    const { rerender } = render(<Harness />);
    fireEvent.click(screen.getByText('page3'));
    expect(window.location.search).toBe('?page=3');
    fireEvent.click(screen.getByText('new'));
    rerender(<Harness />);
    expect(window.location.search).toBe('?status=new');
    expect(state()).toEqual({ page: '1', q: '', status: 'new' });
  });

  it('commits the search once typing pauses, back on page 1, without resetting the page on load', () => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/dashboard/list?page=3&q=tv');
    const { rerender } = render(<Harness />);
    act(() => void vi.advanceTimersByTime(1000));
    expect(window.location.search).toBe('?page=3&q=tv');

    fireEvent.change(screen.getByLabelText('search'), { target: { value: ' laptop ' } });
    act(() => void vi.advanceTimersByTime(399));
    expect(window.location.search).toBe('?page=3&q=tv');
    act(() => void vi.advanceTimersByTime(1));
    rerender(<Harness />);
    expect(window.location.search).toBe('?q=laptop');
    expect(screen.getByLabelText<HTMLInputElement>('search').value).toBe(' laptop ');
  });

  it('adds a history entry for every change, so Back undoes it', () => {
    const { rerender } = render(<Harness />);
    const length = window.history.length;

    fireEvent.click(screen.getByText('page3'));
    expect(window.history.length).toBe(length + 1);
    expect(window.location.search).toBe('?page=3');

    fireEvent.click(screen.getByText('new'));
    expect(window.history.length).toBe(length + 2);

    // Back (popstate) brings the previous URL, and the state follows it.
    window.history.replaceState(null, '', '/dashboard/list?page=2');
    rerender(<Harness />);
    expect(state()).toEqual({ page: '2', q: '', status: 'all' });
  });

  it('writes with a null state, which Next syncs to useSearchParams', () => {
    // Next skips syncing a call whose state carries its markers (window.history.state does).
    window.history.replaceState({ __NA: true }, '', '/dashboard/list');
    const push = vi.spyOn(window.history, 'pushState');
    const replace = vi.spyOn(window.history, 'replaceState');

    writeUrlParams({ status: 'new' }, DEFAULTS);
    writeUrlParams({ page: '2' }, DEFAULTS, 'replace');

    expect(push).toHaveBeenCalledWith(null, '', '/dashboard/list?status=new');
    expect(replace).toHaveBeenLastCalledWith(null, '', '/dashboard/list?status=new&page=2');
    push.mockRestore();
    replace.mockRestore();
  });

  it('keeps unrelated params and the hash', () => {
    window.history.replaceState(null, '', '/dashboard/list?tab=devices#top');
    writeUrlParams({ page: '2' }, { page: '1' });
    expect(`${window.location.search}${window.location.hash}`).toBe('?tab=devices&page=2#top');
  });

  it('parses pages and options defensively', () => {
    expect(parsePage('5')).toBe(5);
    expect(parsePage('0')).toBe(1);
    expect(parsePage('abc')).toBe(1);
    expect(parsePage(undefined)).toBe(1);
    expect(parseOption('grid', ['table', 'grid'] as const, 'table')).toBe('grid');
    expect(parseOption('bogus', ['table', 'grid'] as const, 'table')).toBe('table');
  });
});
