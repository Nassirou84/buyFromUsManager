import { describe, expect, it } from 'vitest';
import { defaultPeriod, fromLocalInput, toLocalInput } from './dates';

describe('deal dates', () => {
  it('converts between ISO dates and datetime-local values in local time', () => {
    const iso = new Date(2027, 10, 26, 9, 30).toISOString();
    expect(toLocalInput(iso)).toBe('2027-11-26T09:30');
    expect(fromLocalInput('2027-11-26T09:30')).toBe(iso);
    expect(toLocalInput(null)).toBe('');
    expect(fromLocalInput('')).toBeNull();
    expect(fromLocalInput('not a date')).toBeNull();
  });

  it('starts a new campaign at the next full hour, for a week', () => {
    const { startsAt, endsAt } = defaultPeriod(new Date(2027, 0, 1, 10, 42));
    expect(new Date(startsAt)).toEqual(new Date(2027, 0, 1, 11, 0));
    expect(new Date(endsAt).getTime() - new Date(startsAt).getTime()).toBe(7 * 24 * 3600 * 1000);
  });
});
