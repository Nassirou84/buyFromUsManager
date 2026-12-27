import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CustomerTabsSection, parseCustomerTab } from './CustomerTabsSection';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string) => key }),
}));

// Minimal stand-in for next/navigation's useSearchParams, kept in step with the URL the way
// Next.js does for history.pushState / replaceState.
const listeners = new Set<() => void>();
vi.mock('next/navigation', async () => {
  const React = await import('react');
  return {
    useSearchParams: () => {
      const [, rerender] = React.useReducer((n: number) => n + 1, 0);
      React.useEffect(() => {
        listeners.add(rerender);
        return () => {
          listeners.delete(rerender);
        };
      }, []);
      return new URLSearchParams(window.location.search);
    },
  };
});
const realReplaceState = window.history.replaceState.bind(window.history);
const realPushState = window.history.pushState.bind(window.history);
vi.spyOn(window.history, 'replaceState').mockImplementation((...args: Parameters<History['replaceState']>) => {
  realReplaceState(...args);
  listeners.forEach((l) => l());
});
const pushSpy = vi.spyOn(window.history, 'pushState').mockImplementation((...args: Parameters<History['pushState']>) => {
  realPushState(...args);
  listeners.forEach((l) => l());
});

const renderSection = (): void => {
  render(<CustomerTabsSection ordersCount={3} orders={<p>orders panel</p>} devices={<p>devices panel</p>} />);
};

describe('CustomerTabsSection', () => {
  afterEach(() => {
    realReplaceState(null, '', '/dashboard/store-customers/7');
    pushSpy.mockClear();
  });

  it('opens the tab named in the URL', () => {
    realReplaceState(null, '', '/dashboard/store-customers/7?tab=devices');
    renderSection();

    expect(screen.getByText('devices panel')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /customer_tab_devices/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('defaults to orders and pushes each tab change to history so Back works', () => {
    realReplaceState(null, '', '/dashboard/store-customers/7');
    renderSection();
    expect(screen.getByText('orders panel')).toBeInTheDocument();

    act(() => {
      fireEvent.click(screen.getByRole('tab', { name: /customer_tab_devices/ }));
    });
    expect(window.location.search).toBe('?tab=devices');
    expect(screen.getByText('devices panel')).toBeInTheDocument();
    expect(pushSpy).toHaveBeenCalledTimes(1);
    // A null state, so Next.js keeps useSearchParams in step.
    expect(pushSpy.mock.calls[0][0]).toBeNull();

    // Orders is the default, so it leaves the URL clean.
    act(() => {
      fireEvent.click(screen.getByRole('tab', { name: /customer_tab_orders/ }));
    });
    expect(window.location.search).toBe('');
    expect(screen.getByText('orders panel')).toBeInTheDocument();
    expect(pushSpy).toHaveBeenCalledTimes(2);

    // Clicking the tab that is already open adds nothing.
    act(() => {
      fireEvent.click(screen.getByRole('tab', { name: /customer_tab_orders/ }));
    });
    expect(pushSpy).toHaveBeenCalledTimes(2);
  });

  it('treats an unknown tab as orders', () => {
    expect(parseCustomerTab('payments')).toBe('orders');
    expect(parseCustomerTab(null)).toBe('orders');
    expect(parseCustomerTab('devices')).toBe('devices');
  });
});
