import {
  CYCLES,
  DEFAULT_CATEGORIES,
  MAX_CATEGORY_LENGTH,
  type Allowance,
  type AppData,
  type Cycle,
  type Expense,
  type Investment,
  type Subscription,
} from '../types';
import { MAX_CENTAVOS } from './currency';
import { isValidISODate } from './dateUtils';

const STORAGE_KEY = 'money-tracker-data-v1';

export const emptyData = (): AppData => ({
  allowances: [], expenses: [], investments: [], subscriptions: [], categories: [...DEFAULT_CATEGORIES],
});

export function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function countRecords(data: AppData): number {
  return data.allowances.length + data.expenses.length + data.investments.length + data.subscriptions.length;
}

// ---- Validation -------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isAmount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= MAX_CENTAVOS;

function base(v: unknown) {
  if (!isObj(v) || typeof v.id !== 'string' || !v.id || !isAmount(v.amount) || !isValidISODate(v.date)) return null;
  return {
    id: v.id,
    amount: v.amount,
    date: v.date,
    notes: text(v.notes),
    createdAt: typeof v.createdAt === 'number' && Number.isFinite(v.createdAt) ? v.createdAt : 0,
  };
}

function toAllowance(v: unknown): Allowance | null {
  return base(v);
}

function toExpense(v: unknown): Expense | null {
  const b = base(v);
  const category = b ? text((v as Obj).category, MAX_CATEGORY_LENGTH) : '';
  if (!b || !category) return null;
  return { ...b, category, description: text((v as Obj).description, 120) };
}

function toInvestment(v: unknown): Investment | null {
  const b = base(v);
  const name = b ? text((v as Obj).name, 80) : '';
  return b && name ? { ...b, name } : null;
}

function toSubscription(v: unknown): Subscription | null {
  if (!isObj(v)) return null;
  const b = base({ ...v, date: v.nextDue });
  const name = text(v.name, 80);
  const cycle = v.cycle as Cycle;
  const category = text(v.category, MAX_CATEGORY_LENGTH);
  if (!b || !name || !CYCLES.includes(cycle) || !category) return null;
  return {
    id: b.id, name, amount: b.amount, cycle, nextDue: b.date, category,
    active: v.active !== false, notes: b.notes, createdAt: b.createdAt,
  };
}

/** Saved category list (defaults if missing/empty), de-duplicated, plus any category a record uses so none is orphaned. */
export function mergeCategories(saved: unknown, used: string[]): string[] {
  const names = Array.isArray(saved) ? saved.map((c) => text(c, MAX_CATEGORY_LENGTH)).filter(Boolean) : [];
  const out: string[] = [];
  for (const name of [...(names.length ? names : DEFAULT_CATEGORIES), ...used]) {
    if (!out.some((c) => c.toLowerCase() === name.toLowerCase())) out.push(name);
  }
  return out;
}

/** Why a new category name can't be added, or null if it's fine. */
export function categoryNameError(name: string, existing: string[]): string | null {
  const n = name.trim();
  if (!n) return 'Type a category name.';
  if (n.length > MAX_CATEGORY_LENGTH) return `Keep it under ${MAX_CATEGORY_LENGTH + 1} characters.`;
  if (n.toLowerCase() === 'all') return '“All” is used by the filter. Pick another name.';
  if (existing.some((c) => c.toLowerCase() === n.toLowerCase())) return 'That category already exists.';
  return null;
}

export interface ValidationResult {
  data: AppData;
  skipped: number;
}

/** Keeps every valid record and counts the invalid or duplicate-ID ones it drops. Null if not an object. */
export function validateData(raw: unknown): ValidationResult | null {
  if (!isObj(raw)) return null;
  let skipped = 0;
  function clean<T extends { id: string }>(list: unknown, convert: (v: unknown) => T | null): T[] {
    if (!Array.isArray(list)) {
      if (list !== undefined) skipped++;
      return [];
    }
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of list) {
      const record = convert(item);
      if (record && !seen.has(record.id)) {
        seen.add(record.id);
        out.push(record);
      } else skipped++;
    }
    return out;
  }
  const expenses = clean(raw.expenses, toExpense);
  const subscriptions = clean(raw.subscriptions, toSubscription); // absent in older data/backups → []
  const categorised = [...expenses, ...subscriptions];
  const categories = mergeCategories(raw.categories, categorised.map((r) => r.category));
  // The list is case-insensitive, so give each record the list's spelling ("food" → "Food"); otherwise filters,
  // breakdowns and the "category in use" check, which compare exactly, would miss it.
  for (const r of categorised) r.category = categories.find((c) => c.toLowerCase() === r.category.toLowerCase())!;
  return {
    data: {
      allowances: clean(raw.allowances, toAllowance),
      expenses,
      investments: clean(raw.investments, toInvestment),
      subscriptions,
      categories,
    },
    skipped,
  };
}

// ---- localStorage -----------------------------------------------------------

/** Keep a copy of data we couldn't fully read, so nothing is ever silently lost. */
function stashUnreadable(raw: string) {
  try {
    localStorage.setItem(`${STORAGE_KEY}-unreadable-${Date.now()}`, raw);
  } catch {
    // Storage full or blocked; nothing more we can do.
  }
}

export function loadData(): { data: AppData; warning: string | null } {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { data: emptyData(), warning: 'Browser storage is unavailable, so changes will not be saved.' };
  }
  if (raw === null) return { data: emptyData(), warning: null };

  let result: ValidationResult | null = null;
  try {
    result = validateData(JSON.parse(raw));
  } catch {
    // Invalid JSON, handled below.
  }
  if (!result) {
    stashUnreadable(raw);
    return {
      data: emptyData(),
      warning: 'Your saved data could not be read, so the app started empty. A copy of the old data was kept in browser storage.',
    };
  }
  if (result.skipped > 0) {
    stashUnreadable(raw);
    return {
      data: result.data,
      warning: `${result.skipped} damaged record(s) were skipped while loading. A copy of the original data was kept.`,
    };
  }
  return { data: result.data, warning: null };
}

export function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

// ---- Backup -----------------------------------------------------------------

export function exportBackup(data: AppData): string {
  return JSON.stringify({ app: 'money-tracker', version: 1, exportedAt: new Date().toISOString(), ...data }, null, 2);
}

/** Parses a backup file. Returns an error message string if it isn't a usable backup. */
export function parseBackup(json: string): ValidationResult | string {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return 'That file is not valid JSON.';
  }
  if (!isObj(raw) || !Array.isArray(raw.allowances) || !Array.isArray(raw.expenses) || !Array.isArray(raw.investments)) {
    return 'That file is not a Money Tracker backup.';
  }
  return validateData(raw)!;
}
