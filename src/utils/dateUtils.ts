// Dates are handled as local 'YYYY-MM-DD' strings. Date objects are only built at local noon,
// so no timezone or daylight-saving shift can move a record to a different day.

export interface DateRange {
  from: string;
  to: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function isValidISODate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    toISODate(parseISODate(value)) === value
  );
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Monday of the week containing `iso`. */
export function startOfWeek(iso: string): string {
  const day = parseISODate(iso).getDay(); // 0 = Sunday
  return addDays(iso, -((day + 6) % 7));
}

/** Sunday of the week containing `iso`. */
export function endOfWeek(iso: string): string {
  return addDays(startOfWeek(iso), 6);
}

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function endOfMonth(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  return toISODate(new Date(y, m, 0, 12));
}

/** First day of the month `months` away from the month containing `iso`. */
export function addMonths(iso: string, months: number): string {
  const [y, m] = iso.split('-').map(Number);
  return toISODate(new Date(y, m - 1 + months, 1, 12));
}

/** Same day `months` later, clamped to that month's last day (Jan 31 + 1 month → Feb 28). */
export function addMonthsClamped(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1, 12);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate();
  target.setDate(Math.min(d, lastDay));
  return toISODate(target);
}

export const weekRange = (iso: string): DateRange => ({ from: startOfWeek(iso), to: endOfWeek(iso) });
export const monthRange = (iso: string): DateRange => ({ from: startOfMonth(iso), to: endOfMonth(iso) });

export function formatDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatMonth(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
}

export function formatRange({ from, to }: DateRange): string {
  return `${formatDate(from)} – ${formatDate(to)}`;
}
