/** An ISO date as the value of a datetime-local input (the admin's local time). */
export const toLocalInput = (iso: string | null | undefined): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

/** A datetime-local input value (local time) as an ISO date, null when empty or invalid. */
export const fromLocalInput = (value: string): string | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** Default period of a new campaign: from the next full hour, for a week. */
export const defaultPeriod = (now: Date = new Date()): { startsAt: string; endsAt: string } => {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 7 * 24 * 3600 * 1000);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
};
