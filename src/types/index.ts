/** Starting expense categories. Users can add their own; the live list is AppData.categories. */
export const DEFAULT_CATEGORIES = ['Transport', 'Food', 'Personal Stuff'];
export const MAX_CATEGORY_LENGTH = 30;
export type Category = string;

// All amounts are integer centavos (₱1.00 = 100) so sums never hit floating-point errors.
// All dates are local calendar dates as 'YYYY-MM-DD' strings.

export interface Allowance {
  id: string;
  amount: number;
  date: string;
  notes: string;
  createdAt: number;
}

export interface Expense {
  id: string;
  amount: number;
  category: Category;
  date: string;
  description: string;
  notes: string;
  createdAt: number;
}

export interface Investment {
  id: string;
  name: string;
  amount: number;
  date: string;
  notes: string;
  createdAt: number;
}

export const CYCLES = ['Weekly', 'Monthly', 'Yearly'] as const;
export type Cycle = (typeof CYCLES)[number];

export interface Subscription {
  id: string;
  name: string;
  amount: number; // charged once per cycle
  cycle: Cycle;
  nextDue: string;
  category: Category; // used when a payment is logged as an expense
  active: boolean;
  notes: string;
  createdAt: number;
}

export interface AppData {
  allowances: Allowance[];
  expenses: Expense[];
  investments: Investment[];
  subscriptions: Subscription[];
  /** Expense category names, in display order. Always includes every category a record uses. */
  categories: string[];
}

/** The record lists (everything except the category names). */
export type Collection = Exclude<keyof AppData, 'categories'>;
export type RecordOf<K extends Collection> = AppData[K][number];

export type Tab = 'dashboard' | 'expenses' | 'investments' | 'subscriptions';
export type NoticeKind = 'success' | 'error';

export interface Actions {
  upsert: <K extends Collection>(key: K, record: RecordOf<K>) => void;
  remove: (key: Collection, id: string) => void;
  notify: (kind: NoticeKind, text: string) => void;
}

export interface PageProps {
  data: AppData;
  today: string;
  actions: Actions;
}
