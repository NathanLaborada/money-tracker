// Phone app: allowance + spending only. Money math, forms, validation and backup logic are shared
// with the laptop app in ../src; this file is just the mobile screens.
import { App as Native } from '@capacitor/app';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import AllowanceForm from '../src/components/AllowanceForm';
import DataBackup from '../src/components/DataBackup';
import ExpenseForm from '../src/components/ExpenseForm';
import Modal from '../src/components/Modal';
import Toast, { type Notice } from '../src/components/Toast';
import { CATEGORIES, type Allowance, type AppData, type Category, type Expense, type NoticeKind } from '../src/types';
import { useToday } from '../src/useToday';
import { dashboardSummary, filterByRange, filterExpenses, newestFirst, recentActivity, sumAmounts, totalInRange } from '../src/utils/calculations';
import { formatPeso } from '../src/utils/currency';
import { addDays, addMonths, formatDate, formatMonth, formatRange, monthRange, weekRange } from '../src/utils/dateUtils';
import { saveData, shareBackup } from './store';

type View = 'home' | 'spending' | 'allowance';
type Sheet =
  | { kind: 'add' }
  | { kind: 'data' }
  | { kind: 'expense'; record?: Expense }
  | { kind: 'allowance'; record?: Allowance }
  | null;

interface Props {
  boot: { data: AppData; warning: string | null };
}

export default function App({ boot }: Props) {
  const [data, setData] = useState(boot.data);
  const [view, setView] = useState<View>('home');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [notice, setNotice] = useState<Notice | null>(boot.warning ? { id: 0, kind: 'error', text: boot.warning } : null);
  const today = useToday();

  const notify = useCallback((kind: NoticeKind, text: string) => setNotice({ id: Date.now(), kind, text }), []);
  const dismiss = useCallback(() => setNotice(null), []);

  // Auto-save after every change.
  useEffect(() => {
    saveData(data).then((ok) => ok || notify('error', 'Could not save to phone storage. Your latest change may be lost.'));
  }, [data, notify]);

  // Android back button: close the sheet, then go Home, then leave the app.
  const nav = useRef({ sheet, view });
  nav.current = { sheet, view };
  useEffect(() => {
    const listener = Native.addListener('backButton', () => {
      if (nav.current.sheet) setSheet(null);
      else if (nav.current.view !== 'home') setView('home');
      else Native.minimizeApp();
    });
    return () => void listener.then((l) => l.remove());
  }, []);

  function upsert<K extends 'allowances' | 'expenses'>(key: K, record: AppData[K][number]) {
    setData((d) => {
      const list = d[key] as { id: string }[];
      const next = list.some((r) => r.id === record.id) ? list.map((r) => (r.id === record.id ? record : r)) : [...list, record];
      return { ...d, [key]: next };
    });
  }

  function remove(key: 'allowances' | 'expenses', id: string, what: string) {
    if (!window.confirm(`Delete ${what}?\n\nThis cannot be undone.`)) return;
    setData((d) => ({ ...d, [key]: (d[key] as { id: string }[]).filter((r) => r.id !== id) }));
    setSheet(null);
    notify('success', 'Deleted.');
  }

  const editExpense = (e: Expense) => setSheet({ kind: 'expense', record: e });
  const editAllowance = (a: Allowance) => setSheet({ kind: 'allowance', record: a });
  const screen = { data, today, editExpense, editAllowance };

  return (
    <div className="app">
      <header className="topbar">
        <span className="wordmark" aria-label="Money Tracker">
          money
        </span>
        <button type="button" className="mono link" onClick={() => setSheet({ kind: 'data' })}>
          backup ↗
        </button>
      </header>

      <main>
        {view === 'home' && <Home {...screen} />}
        {view === 'spending' && <Spending {...screen} />}
        {view === 'allowance' && <AllowanceList {...screen} />}
      </main>

      <nav className="tabbar" aria-label="Sections">
        {(
          [
            ['home', 'home', null],
            ['spending', 'spending', data.expenses.length],
            ['allowance', 'allowance', data.allowances.length],
          ] as const
        ).map(([id, label, count]) => (
          <button key={id} type="button" className="tab" aria-current={view === id ? 'page' : undefined} onClick={() => (setView(id), window.scrollTo(0, 0))}>
            {label}
            {count !== null && <sup>({count})</sup>}
          </button>
        ))}
        <button type="button" className="fab" aria-label="Add expense or allowance" onClick={() => setSheet({ kind: 'add' })}>
          +
        </button>
      </nav>

      {sheet?.kind === 'add' && (
        <Modal title="Add" onClose={() => setSheet(null)}>
          <div className="choice">
            <button type="button" className="choice-btn" onClick={() => setSheet({ kind: 'expense' })}>
              <span className="mono">out</span>
              Expense
            </button>
            <button type="button" className="choice-btn hot" onClick={() => setSheet({ kind: 'allowance' })}>
              <span className="mono">in</span>
              Allowance
            </button>
          </div>
          <button type="button" className="btn btn-ghost wide" onClick={() => setSheet(null)}>
            Cancel
          </button>
        </Modal>
      )}

      {sheet?.kind === 'expense' && (
        <Modal title={sheet.record ? 'Edit expense' : 'New expense'} onClose={() => setSheet(null)}>
          <ExpenseForm
            initial={sheet.record}
            today={today}
            onCancel={() => setSheet(null)}
            onSave={(e) => {
              upsert('expenses', e);
              setSheet(null);
              notify('success', sheet.record ? 'Expense updated.' : `Expense of ${formatPeso(e.amount)} saved.`);
            }}
          />
          {sheet.record && (
            <DeleteButton onClick={() => remove('expenses', sheet.record!.id, `this ${formatPeso(sheet.record!.amount)} expense`)} />
          )}
        </Modal>
      )}

      {sheet?.kind === 'allowance' && (
        <Modal title={sheet.record ? 'Edit allowance' : 'New allowance'} onClose={() => setSheet(null)}>
          <AllowanceForm
            initial={sheet.record}
            today={today}
            onCancel={() => setSheet(null)}
            onSave={(a) => {
              upsert('allowances', a);
              setSheet(null);
              notify('success', sheet.record ? 'Allowance updated.' : `Allowance of ${formatPeso(a.amount)} added.`);
            }}
          />
          {sheet.record && (
            <DeleteButton onClick={() => remove('allowances', sheet.record!.id, `this ${formatPeso(sheet.record!.amount)} allowance`)} />
          )}
        </Modal>
      )}

      {sheet?.kind === 'data' && (
        <Modal title="Your data" onClose={() => setSheet(null)}>
          <DataBackup
            data={data}
            onReplace={(d) => {
              setData(d);
              setSheet(null);
            }}
            notify={(kind, text) => {
              setSheet(null); // toasts sit behind an open <dialog>, so close it to show the message
              notify(kind, text);
            }}
            note="Saved only on this phone. Uninstalling the app deletes it, so export a backup now and then."
            onExport={shareBackup}
          />
          <button type="button" className="btn btn-ghost wide" onClick={() => setSheet(null)}>
            Close
          </button>
        </Modal>
      )}

      <Toast notice={notice} onDismiss={dismiss} />
    </div>
  );
}

// ---- Screens ---------------------------------------------------------------------

interface ScreenProps {
  data: AppData;
  today: string;
  editExpense: (e: Expense) => void;
  editAllowance: (a: Allowance) => void;
}

function Home({ data, today, editExpense, editAllowance }: ScreenProps) {
  const s = dashboardSummary(data, today);
  const weekExpenses = filterByRange(data.expenses, s.week);
  const byCategory = CATEGORIES.map((c) => ({ c, amount: sumAmounts(weekExpenses.filter((e) => e.category === c)) }));
  const top = Math.max(1, ...byCategory.map((x) => x.amount));
  const over = s.remaining < 0;

  return (
    <>
      <section className={`hero${over ? ' hero-over' : ''}`} aria-label="Remaining this week">
        <span className="hero-word" aria-hidden="true">
          pera
        </span>
        <p className="mono hero-label">{over ? 'overspent' : 'left to spend'} · this week</p>
        <p className="hero-amount">{formatPeso(s.remaining)}</p>
        <p className="mono hero-meta">
          {formatPeso(s.weekAllowance)} in − {formatPeso(s.weekExpenses)} out
          <br />
          {formatRange(s.week)}
        </p>
      </section>

      <div className="stats">
        <Stat label="spent · week" value={formatPeso(s.weekExpenses)} />
        <Stat label={`spent · ${formatMonth(today).split(' ')[0].toLowerCase()}`} value={formatPeso(s.monthExpenses)} />
      </div>

      <Title count={weekExpenses.length}>This week</Title>
      <ul className="bars">
        {byCategory.map(({ c, amount }) => (
          <li key={c}>
            <div className="bar-head">
              <span>{c}</span>
              <span className="mono">{formatPeso(amount)}</span>
            </div>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${(amount / top) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>

      <Title>Recent</Title>
      <List empty="Nothing yet. Tap + to add your allowance, then log what you spend.">
        {recentActivity(data, 8).map((item) => {
          const isIn = item.type === 'Allowance';
          const open = () => {
            if (isIn) editAllowance(data.allowances.find((a) => a.id === item.id)!);
            else editExpense(data.expenses.find((e) => e.id === item.id)!);
          };
          return <Row key={item.id} date={item.date} title={item.label} sub={item.detail} amount={item.amount} isIn={isIn} onClick={open} />;
        })}
      </List>
      <p className="footnote mono">Weeks run Monday–Sunday. Unused allowance does not carry over.</p>
    </>
  );
}

type Mode = 'week' | 'month' | 'all';

function Spending({ data, today, editExpense }: ScreenProps) {
  const [mode, setMode] = useState<Mode>('week');
  const [anchor, setAnchor] = useState(today);
  const [category, setCategory] = useState<Category | 'All'>('All');

  const range = mode === 'week' ? weekRange(anchor) : mode === 'month' ? monthRange(anchor) : {};
  const shown = newestFirst(filterExpenses(data.expenses, range, category));
  const label = mode === 'week' ? formatRange(weekRange(anchor)) : mode === 'month' ? formatMonth(anchor) : 'All time';
  const step = (n: number) => setAnchor(mode === 'week' ? addDays(anchor, n * 7) : addMonths(anchor, n));

  return (
    <>
      <Title count={data.expenses.length}>Spending</Title>
      <div className="pills" role="group" aria-label="Period">
        {(['week', 'month', 'all'] as Mode[]).map((m) => (
          <button key={m} type="button" className="pill" aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m}
          </button>
        ))}
      </div>

      <div className="period">
        {mode !== 'all' && (
          <button type="button" className="round" onClick={() => step(-1)} aria-label={`Previous ${mode}`}>
            ‹
          </button>
        )}
        <button type="button" className="mono period-label" onClick={() => setAnchor(today)} title="Back to today">
          {label}
        </button>
        {mode !== 'all' && (
          <button type="button" className="round" onClick={() => step(1)} aria-label={`Next ${mode}`}>
            ›
          </button>
        )}
      </div>

      <div className="pills scroll" role="group" aria-label="Category">
        {(['All', ...CATEGORIES] as const).map((c) => (
          <button key={c} type="button" className="pill" aria-pressed={category === c} onClick={() => setCategory(c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="total">
        <span className="mono">{shown.length} expense(s)</span>
        <span className="total-amount">{formatPeso(sumAmounts(shown))}</span>
      </div>

      <List empty={data.expenses.length ? 'No expenses match this filter.' : 'No expenses yet. Tap + to add one.'}>
        {shown.map((e) => (
          <Row key={e.id} date={e.date} title={e.description || e.category} sub={e.category} amount={e.amount} onClick={() => editExpense(e)} />
        ))}
      </List>
    </>
  );
}

function AllowanceList({ data, today, editAllowance }: ScreenProps) {
  const month = monthRange(today);
  return (
    <>
      <Title count={data.allowances.length}>Allowance</Title>
      <div className="stats">
        <Stat label="this week" value={formatPeso(totalInRange(data.allowances, weekRange(today)))} />
        <Stat label={formatMonth(month.from).toLowerCase()} value={formatPeso(totalInRange(data.allowances, month))} />
      </div>
      <List empty="No allowance yet. Tap + to add this week's allowance.">
        {newestFirst(data.allowances).map((a) => (
          <Row key={a.id} date={a.date} title={a.notes || 'Allowance'} sub="Allowance" amount={a.amount} isIn onClick={() => editAllowance(a)} />
        ))}
      </List>
    </>
  );
}

// ---- Small pieces ------------------------------------------------------------------

function Title({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <h1 className="title">
      {children}
      {count !== undefined && <sup className="mono">({count})</sup>}
    </h1>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <p className="mono">{label}</p>
      <p className="stat-value">{value}</p>
    </div>
  );
}

function List({ children, empty }: { children: ReactNode[]; empty: string }) {
  return children.length ? <ul className="list">{children}</ul> : <p className="empty mono">{empty}</p>;
}

interface RowProps {
  date: string;
  title: string;
  sub: string;
  amount: number;
  isIn?: boolean;
  onClick: () => void;
}

function Row({ date, title, sub, amount, isIn, onClick }: RowProps) {
  return (
    <li>
      <button type="button" className="row" onClick={onClick}>
        <span className="row-main">
          <span className="row-title">{title}</span>
          <span className="mono row-sub">
            {formatDate(date)} · {sub}
          </span>
        </span>
        <span className={`row-amount${isIn ? ' in' : ''}`}>
          {isIn ? '+' : '−'}
          {formatPeso(amount)}
        </span>
      </button>
    </li>
  );
}

function DeleteButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="btn btn-danger wide" onClick={onClick}>
      Delete
    </button>
  );
}
