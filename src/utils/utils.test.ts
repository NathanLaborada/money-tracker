import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AppData, Category, Cycle } from '../types';
import {
  carryOver, dailyPace, dailyTotals, dashboardSummary, dueStatus, filterExpenses, investmentBreakdown, monthlyCost, newestFirst, nextDueDate, recentActivity,
  subscriptionSummary,
} from './calculations';
import { formatPeso, parseAmount } from './currency';
import { addMonths, endOfMonth, isValidISODate, monthRange, startOfWeek, weekRange } from './dateUtils';
import { categoryNameError, mergeCategories, parseBackup, validateData } from './storage';

let seq = 0;
const allowance = (amount: number, date: string) => ({ id: `a${++seq}`, amount, date, notes: '', createdAt: seq });
const expense = (amount: number, date: string, category: Category = 'Food') =>
  ({ id: `e${++seq}`, amount, date, category, description: '', notes: '', createdAt: seq });
const investment = (name: string, amount: number) =>
  ({ id: `i${++seq}`, name, amount, date: '2026-10-01', notes: '', createdAt: seq });
const subscription = (name: string, amount: number, cycle: Cycle, nextDue: string) =>
  ({ id: `s${++seq}`, name, amount, cycle, nextDue, category: 'Personal Stuff' as const, active: true, notes: '', createdAt: seq });

describe('currency', () => {
  it('parses amounts into integer centavos', () => {
    expect(parseAmount('125')).toBe(12500);
    expect(parseAmount('125.5')).toBe(12550);
    expect(parseAmount(' 1,234.56 ')).toBe(123456);
    expect(parseAmount('.5')).toBe(50);
    expect(parseAmount('0.10')! + parseAmount('0.20')!).toBe(30); // no 0.30000000000000004
  });
  it('rejects zero, negative, junk and too many decimals', () => {
    for (const bad of ['', '0', '0.00', '-5', 'abc', '1.234', '1e5', '.', '99999999999']) {
      expect(parseAmount(bad)).toBeNull();
    }
  });
  it('formats pesos with two decimals', () => {
    expect(formatPeso(123456)).toBe('₱1,234.56');
    expect(formatPeso(0)).toBe('₱0.00');
    expect(formatPeso(-5000)).toContain('50.00');
  });
});

describe('dates', () => {
  it('weeks run Monday to Sunday', () => {
    expect(weekRange('2026-10-13')).toEqual({ from: '2026-10-12', to: '2026-10-18' }); // Tuesday
    expect(startOfWeek('2026-10-12')).toBe('2026-10-12'); // Monday is its own start
    expect(startOfWeek('2026-10-18')).toBe('2026-10-12'); // Sunday belongs to previous Monday
  });
  it('weeks cross month and year boundaries', () => {
    expect(weekRange('2026-10-01')).toEqual({ from: '2026-09-28', to: '2026-10-04' });
    expect(weekRange('2027-01-01')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });
  it('months use real calendar lengths', () => {
    expect(monthRange('2026-10-13')).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-01');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-01');
  });
  it('validates ISO dates', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('13/10/2026')).toBe(false);
    expect(isValidISODate(20261013)).toBe(false);
  });
});

describe('dashboard summary', () => {
  const today = '2026-10-13';
  const data: AppData = {
    allowances: [allowance(100000, '2026-10-12'), allowance(50000, '2026-10-15'), allowance(99900, '2026-10-05')],
    expenses: [
      expense(12000, '2026-10-13', 'Transport'),
      expense(8050, '2026-10-14', 'Food'),
      expense(3000, '2026-10-18', 'Personal Stuff'),
      expense(10000, '2026-10-02'), // this month, previous week
      expense(77700, '2026-09-30'), // previous month
    ],
    investments: [investment('Index Fund', 500000)],
    subscriptions: [],
    categories: [],
  };
  const s = dashboardSummary(data, today);

  it('adds all allowance entries in the current week together', () => {
    expect(s.weekAllowance).toBe(150000);
  });
  it('counts every category in weekly and monthly totals', () => {
    expect(s.weekExpenses).toBe(12000 + 8050 + 3000);
    expect(s.monthExpenses).toBe(12000 + 8050 + 3000 + 10000);
  });
  it('remaining = week allowance - week expenses, investments not subtracted', () => {
    expect(s.remaining).toBe(150000 - 23050);
    expect(s.totalInvested).toBe(500000);
  });
  it('shows negative balance when overspent', () => {
    const over = dashboardSummary({ ...data, expenses: [expense(200000, today)] }, today);
    expect(over.remaining).toBe(-50000);
  });
  it('carries over earlier weeks only, deficits included', () => {
    const d = { ...data, allowances: [allowance(100000, '2026-10-05'), allowance(50000, today)], expenses: [expense(30000, '2026-10-11'), expense(9000, today)] };
    expect(carryOver(d, today)).toBe(70000); // this week's records are not carried
    expect(carryOver({ ...d, expenses: [expense(130000, '2026-10-06')] }, today)).toBe(-30000);
  });
  it('limits carry-over to the chosen period, in whole weeks', () => {
    // today is Tue 2026-10-13, so this week starts Mon 2026-10-12.
    const d = {
      ...data,
      allowances: [allowance(1000, '2026-10-05'), allowance(2000, '2026-09-28'), allowance(4000, '2026-09-06'), allowance(8000, '2025-10-06'), allowance(16000, '2025-10-05')],
      expenses: [expense(500, '2026-10-12')], // this week: never carried
    };
    expect(carryOver(d, today, 'off')).toBe(0);
    expect(carryOver(d, today, '2w')).toBe(1000 + 2000); // weeks starting Sep 28 and Oct 5
    expect(carryOver(d, today, 'month')).toBe(1000 + 2000); // back to the week of Sat Sep 12 (Mon Sep 7), so Sun Sep 6 is out
    expect(carryOver(d, today, 'year')).toBe(1000 + 2000 + 4000 + 8000); // back to the week of 2025-10-12 (Mon Oct 6)
    expect(carryOver(d, today, 'all')).toBe(31000);
  });
  it('empty data gives zeros', () => {
    const empty = dashboardSummary({ allowances: [], expenses: [], investments: [], subscriptions: [], categories: [] }, today);
    expect(empty).toMatchObject({ weekAllowance: 0, weekExpenses: 0, remaining: 0, monthExpenses: 0, totalInvested: 0 });
  });
  it('editing or deleting an expense changes the derived totals', () => {
    const edited = { ...data, expenses: data.expenses.map((e, i) => (i === 0 ? { ...e, amount: 2000 } : e)) };
    expect(dashboardSummary(edited, today).weekExpenses).toBe(s.weekExpenses - 10000);
    const deleted = { ...data, expenses: data.expenses.slice(1) };
    expect(dashboardSummary(deleted, today).remaining).toBe(s.remaining + 12000);
  });
  it('filtering expenses does not change the underlying records', () => {
    const before = JSON.stringify(data);
    expect(filterExpenses(data.expenses, weekRange(today), 'Food')).toHaveLength(1);
    expect(filterExpenses(data.expenses, { from: '2026-09-01', to: '' }, 'All')).toHaveLength(5);
    expect(JSON.stringify(data)).toBe(before);
    expect(dashboardSummary(data, today)).toEqual(s);
  });
  it('lists newest first and mixes activity types', () => {
    expect(newestFirst(data.expenses)[0].date).toBe('2026-10-18');
    const activity = recentActivity(data, 3);
    expect(activity.map((a) => a.type)).toEqual(['Expense', 'Allowance', 'Expense']);
  });
});

describe('investment breakdown', () => {
  it('aggregates same names and shares sum to 100%', () => {
    const slices = investmentBreakdown([
      investment('Index Fund', 30000), investment('index fund ', 20000), investment('Crypto', 25000), investment('Bonds', 25000),
    ]);
    expect(slices).toHaveLength(3);
    expect(slices[0]).toEqual({ name: 'Index Fund', amount: 50000, share: 50 });
    expect(slices.reduce((t, s) => t + s.share, 0)).toBeCloseTo(100);
  });
  it('handles an empty list without dividing by zero', () => {
    expect(investmentBreakdown([])).toEqual([]);
  });
});

describe('storage validation', () => {
  it('drops corrupted and duplicate records, keeps good ones', () => {
    const good = expense(1000, '2026-10-13');
    const result = validateData({
      allowances: [allowance(500, '2026-10-13'), { id: 'x', amount: -1, date: '2026-10-13' }, null],
      expenses: [good, good, { ...good, id: 'y', category: '  ' }, { ...good, id: 'z', amount: 1.5 }],
      investments: 'oops',
    })!;
    expect(result.data.allowances).toHaveLength(1);
    expect(result.data.expenses).toEqual([good]);
    expect(result.data.investments).toEqual([]);
    expect(result.skipped).toBe(6);
  });
  it('rejects non-objects and non-backups', () => {
    expect(validateData(null)).toBeNull();
    expect(validateData([1, 2])).toBeNull();
    expect(parseBackup('not json')).toBeTypeOf('string');
    expect(parseBackup('{"foo":1}')).toBeTypeOf('string');
    expect(parseBackup('{"allowances":[],"expenses":[],"investments":[]}')).toEqual({
      data: { allowances: [], expenses: [], investments: [], subscriptions: [], categories: ['Transport', 'Food', 'Personal Stuff'] }, skipped: 0,
    });
  });
  it('validates subscriptions and accepts older data without them', () => {
    const good = subscription('Spotify', 14900, 'Monthly', '2026-10-20');
    const result = validateData({
      allowances: [], expenses: [], investments: [],
      subscriptions: [good, { ...good, id: 'bad1', cycle: 'Daily' }, { ...good, id: 'bad2', nextDue: '2026-13-01' }],
    })!;
    expect(result.data.subscriptions).toEqual([good]);
    expect(result.skipped).toBe(2);
    expect(validateData({ allowances: [], expenses: [], investments: [] })).toMatchObject({ skipped: 0, data: { subscriptions: [] } });
  });
});

describe('subscriptions', () => {
  const today = '2026-10-14';
  it('advances the due date by one cycle, clamping month ends', () => {
    expect(nextDueDate('2026-10-14', 'Weekly')).toBe('2026-10-21');
    expect(nextDueDate('2026-10-31', 'Monthly')).toBe('2026-11-30');
    expect(nextDueDate('2026-12-15', 'Monthly')).toBe('2027-01-15');
    expect(nextDueDate('2028-02-29', 'Yearly')).toBe('2029-02-28');
  });
  it('converts costs to monthly and yearly, counting active only', () => {
    expect(monthlyCost(subscription('A', 120000, 'Yearly', today))).toBe(10000);
    expect(monthlyCost(subscription('B', 10000, 'Weekly', today))).toBe(43333); // 52 weeks / 12
    const s = subscriptionSummary(
      [
        subscription('Netflix', 54900, 'Monthly', '2026-10-10'), // overdue
        subscription('Spotify', 14900, 'Monthly', '2026-10-21'), // due within 7 days
        subscription('iCloud', 120000, 'Yearly', '2027-01-01'),
        { ...subscription('Gym', 99900, 'Monthly', today), active: false },
      ],
      today,
    );
    expect(s).toEqual({ active: 3, paused: 1, yearly: 54900 * 12 + 14900 * 12 + 120000, monthly: 79800, overdue: 1, dueSoon: 1 });
  });
  it('labels due status', () => {
    expect(dueStatus(subscription('X', 100, 'Monthly', today), today)).toBe('soon');
    expect(dueStatus(subscription('X', 100, 'Monthly', '2026-10-22'), today)).toBe('later');
    expect(dueStatus({ ...subscription('X', 100, 'Monthly', '2026-01-01'), active: false }, today)).toBe('paused');
  });
});

describe('custom categories', () => {
  it('keeps custom categories and adds any a record uses', () => {
    const result = validateData({
      allowances: [], investments: [],
      expenses: [expense(100, '2026-10-13', 'Games')],
      categories: ['Food', ' food ', 'School', '', 42],
    })!;
    expect(result.skipped).toBe(0);
    expect(result.data.expenses[0].category).toBe('Games');
    expect(result.data.categories).toEqual(['Food', 'School', 'Games']);
  });
  it('gives records the list spelling when only the case differs', () => {
    const { data } = validateData({
      allowances: [], investments: [],
      expenses: [expense(100, '2026-10-13', 'food'), expense(200, '2026-10-13', 'FOOD')],
      subscriptions: [{ ...subscription('Music', 100, 'Monthly', '2026-10-20'), category: 'personal stuff' }],
      categories: ['Food', 'Personal Stuff'],
    })!;
    expect(data.categories).toEqual(['Food', 'Personal Stuff']);
    expect(data.expenses.map((e) => e.category)).toEqual(['Food', 'Food']);
    expect(data.subscriptions[0].category).toBe('Personal Stuff');
    expect(filterExpenses(data.expenses, {}, 'Food')).toHaveLength(2);
  });
  it('falls back to the defaults for old data', () => {
    expect(mergeCategories(undefined, [])).toEqual(['Transport', 'Food', 'Personal Stuff']);
    expect(mergeCategories([], ['Load'])).toEqual(['Transport', 'Food', 'Personal Stuff', 'Load']);
  });
  it('rejects empty, duplicate, reserved and too-long names', () => {
    const list = ['Food'];
    expect(categoryNameError('School', list)).toBeNull();
    for (const bad of ['', '  ', 'food', 'All', 'x'.repeat(31)]) expect(categoryNameError(bad, list)).not.toBeNull();
  });
});

describe('offline', () => {
  it('loads no fonts, styles or scripts from the internet', () => {
    for (const file of ['index.html', 'mobile/index.html', 'src/styles.css', 'mobile/mobile.css']) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/(@import\s+|url\(\s*['"]?|(href|src)=["'])(https?:)?\/\//);
    }
  });
});

describe('weekly pace and daily totals', () => {
  it('splits what is left over the rest of the week, today included', () => {
    expect(dailyPace(70000, '2026-10-12')).toEqual({ daysLeft: 7, perDay: 10000 }); // Monday
    expect(dailyPace(10001, '2026-10-17')).toEqual({ daysLeft: 2, perDay: 5000 }); // Saturday, rounds down
    expect(dailyPace(-500, '2026-10-18')).toEqual({ daysLeft: 1, perDay: 0 }); // overspent Sunday
  });
  it('totals each day Monday to Sunday', () => {
    const list = [expense(100, '2026-10-12'), expense(250, '2026-10-12'), expense(900, '2026-10-18'), expense(5, '2026-10-19')];
    expect(dailyTotals(list, '2026-10-12')).toEqual([350, 0, 0, 0, 0, 0, 900]);
  });
});
