import type { AppData, Category, Cycle, Expense, Investment, Subscription } from '../types';
import { addDays, addMonthsClamped, monthRange, parseISODate, weekRange, type DateRange } from './dateUtils';

/** Open-ended range: an empty/missing `from` or `to` means no limit on that side. */
export type RangeFilter = Partial<DateRange>;

export function sumAmounts(records: { amount: number }[]): number {
  return records.reduce((total, r) => total + r.amount, 0);
}

export function inRange(date: string, range: RangeFilter): boolean {
  return (!range.from || date >= range.from) && (!range.to || date <= range.to);
}

export function filterByRange<T extends { date: string }>(records: T[], range: RangeFilter): T[] {
  return records.filter((r) => inRange(r.date, range));
}

export function totalInRange(records: { date: string; amount: number }[], range: RangeFilter): number {
  return sumAmounts(filterByRange(records, range));
}

/** Newest transaction date first; same-day records ordered by when they were entered. */
export function newestFirst<T extends { date: string; createdAt: number }>(records: T[]): T[] {
  return [...records].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function filterExpenses(expenses: Expense[], range: RangeFilter, category: Category | 'All'): Expense[] {
  return filterByRange(expenses, range).filter((e) => category === 'All' || e.category === category);
}

export interface DashboardSummary {
  week: DateRange;
  month: DateRange;
  weekAllowance: number;
  weekExpenses: number;
  remaining: number;
  monthExpenses: number;
  totalInvested: number;
}

export function dashboardSummary(data: AppData, today: string): DashboardSummary {
  const week = weekRange(today);
  const month = monthRange(today);
  const weekAllowance = totalInRange(data.allowances, week);
  const weekExpenses = totalInRange(data.expenses, week);
  return {
    week,
    month,
    weekAllowance,
    weekExpenses,
    remaining: weekAllowance - weekExpenses,
    monthExpenses: totalInRange(data.expenses, month),
    // Investments are tracked separately and never reduce the allowance.
    totalInvested: sumAmounts(data.investments),
  };
}

export type CarryPeriod = 'off' | '2w' | 'month' | 'year' | 'all';

/** Allowance left over from weeks before the one containing `today`. Overspending carries too, as a negative.
 *  `period` sets how far back: the 2 weeks / month / year before this week (widened to whole Monday–Sunday weeks,
 *  so a week's allowance and its spending are never split), every earlier week, or nothing. */
export function carryOver(data: AppData, today: string, period: CarryPeriod = 'all'): number {
  if (period === 'off') return 0;
  const start = weekRange(today).from;
  const back = { '2w': addDays(start, -14), month: addMonthsClamped(start, -1), year: addMonthsClamped(start, -12), all: undefined }[period];
  const before = { from: back && weekRange(back).from, to: addDays(start, -1) };
  return totalInRange(data.allowances, before) - totalInRange(data.expenses, before);
}

/** Days left in the Monday–Sunday week (today included) and how much can be spent per day, rounded down. */
export function dailyPace(remaining: number, today: string): { daysLeft: number; perDay: number } {
  const daysLeft = 7 - ((parseISODate(today).getDay() + 6) % 7);
  return { daysLeft, perDay: remaining > 0 ? Math.floor(remaining / daysLeft) : 0 };
}

/** Spending per day for the 7 days starting at `weekStart` (Monday first). */
export function dailyTotals(expenses: Expense[], weekStart: string): number[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(weekStart, i);
    return totalInRange(expenses, { from: day, to: day });
  });
}

export interface InvestmentSlice {
  name: string;
  amount: number;
  share: number; // percent of total, 0–100
}

/** Groups investments by name (ignoring case and extra spaces), largest first. */
export function investmentBreakdown(investments: Investment[]): InvestmentSlice[] {
  const groups = new Map<string, { name: string; amount: number }>();
  for (const inv of investments) {
    const key = inv.name.trim().toLowerCase();
    const group = groups.get(key);
    if (group) group.amount += inv.amount;
    else groups.set(key, { name: inv.name.trim(), amount: inv.amount });
  }
  const total = sumAmounts(investments);
  return [...groups.values()]
    .map((g) => ({ ...g, share: total > 0 ? (g.amount / total) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

// ---- Subscriptions ------------------------------------------------------------

export const CYCLES_PER_YEAR: Record<Cycle, number> = { Weekly: 52, Monthly: 12, Yearly: 1 };

// ponytail: month-end due dates drift after a short month (Jan 31 → Feb 28 → Mar 28); store a billing day if that matters.
export function nextDueDate(iso: string, cycle: Cycle): string {
  return cycle === 'Weekly' ? addDays(iso, 7) : addMonthsClamped(iso, cycle === 'Monthly' ? 1 : 12);
}

/** Approximate cost per month in centavos (weekly = 52 charges a year). */
export function monthlyCost(s: Subscription): number {
  return Math.round((s.amount * CYCLES_PER_YEAR[s.cycle]) / 12);
}

export type DueStatus = 'paused' | 'overdue' | 'soon' | 'later';

/** "soon" = due within the next 7 days, today included. */
export function dueStatus(s: Subscription, today: string): DueStatus {
  if (!s.active) return 'paused';
  if (s.nextDue < today) return 'overdue';
  return s.nextDue <= addDays(today, 7) ? 'soon' : 'later';
}

export interface SubscriptionSummary {
  active: number;
  paused: number;
  monthly: number;
  yearly: number;
  overdue: number;
  dueSoon: number;
}

/** Totals count active subscriptions only. */
export function subscriptionSummary(subs: Subscription[], today: string): SubscriptionSummary {
  const active = subs.filter((s) => s.active);
  const yearly = active.reduce((t, s) => t + s.amount * CYCLES_PER_YEAR[s.cycle], 0);
  const statuses = active.map((s) => dueStatus(s, today));
  return {
    active: active.length,
    paused: subs.length - active.length,
    monthly: Math.round(yearly / 12),
    yearly,
    overdue: statuses.filter((x) => x === 'overdue').length,
    dueSoon: statuses.filter((x) => x === 'soon').length,
  };
}

/** Active first, then soonest due date. */
export function sortSubscriptions(subs: Subscription[]): Subscription[] {
  return [...subs].sort(
    (a, b) => Number(b.active) - Number(a.active) || a.nextDue.localeCompare(b.nextDue) || a.name.localeCompare(b.name),
  );
}

export interface ActivityItem {
  id: string;
  type: 'Allowance' | 'Expense';
  date: string;
  label: string;
  detail: string;
  amount: number;
  createdAt: number;
}

export function recentActivity(data: AppData, limit: number): ActivityItem[] {
  const items: ActivityItem[] = [
    ...data.allowances.map((a) => ({
      id: a.id, type: 'Allowance' as const, date: a.date, label: a.notes || 'Allowance received',
      detail: 'Allowance', amount: a.amount, createdAt: a.createdAt,
    })),
    ...data.expenses.map((e) => ({
      id: e.id, type: 'Expense' as const, date: e.date, label: e.description || e.category,
      detail: e.category, amount: e.amount, createdAt: e.createdAt,
    })),
  ];
  return newestFirst(items).slice(0, limit);
}
