import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CustomerTabs } from './CustomerTabs';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string) => key }),
}));

describe('CustomerTabs', () => {
  it('marks the active tab and shows the order count', () => {
    render(<CustomerTabs active="orders" onChange={vi.fn()} ordersCount={12} />);

    const orders = screen.getByRole('tab', { name: /customer_tab_orders/ });
    expect(orders).toHaveAttribute('aria-selected', 'true');
    expect(orders).toHaveTextContent('12');
    expect(screen.getByRole('tab', { name: /customer_tab_devices/ })).toHaveAttribute('aria-selected', 'false');
  });

  it('switches tabs on click and with the arrow keys', () => {
    const onChange = vi.fn();
    render(<CustomerTabs active="orders" onChange={onChange} />);

    fireEvent.click(screen.getByRole('tab', { name: /customer_tab_devices/ }));
    expect(onChange).toHaveBeenLastCalledWith('devices');

    fireEvent.keyDown(screen.getByRole('tab', { name: /customer_tab_orders/ }), { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('devices');
  });
});
