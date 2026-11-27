// Phone app: allowance + spending only. Money math, forms, validation and backup logic are shared
// with the laptop app in ../src; this file is just the mobile screens.
import { App as Native } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import AllowanceForm from '../src/components/AllowanceForm';
import DataBackup from '../src/components/DataBackup';
import ExpenseForm from '../src/components/ExpenseForm';
import Modal from '../src/components/Modal';
import Toast, { type Notice } from '../src/components/Toast';
import { MAX_CATEGORY_LENGTH, type Allowance, type AppData, type Expense, type NoticeKind } from '../src/types';
import { useToday } from '../src/useToday';
import {
  dailyPace, dailyTotals, dashboardSummary, filterByRange, filterExpenses, newestFirst, recentActivity, sumAmounts, totalInRange,
} from '../src/utils/calculations';
import { formatPeso } from '../src/utils/currency';
import { addDays, addMonths, formatDate, formatMonth, formatRange, monthRange, weekRange } from '../src/utils/dateUtils';
import { categoryNameError, newId } from '../src/utils/storage';
import { applyTheme, saveData, saveTheme, shareBackup, THEMES, type ThemeId } from './store';

type View = 'home' | 'spending' | 'allowance';
type Sheet =
  | { kind: 'add' }
  | { kind: 'settings' }
  | { kind: 'expense'; record?: Expense; date?: string; saved?: number } // saved = count from "Save & add another"
  | { kind: 'allowance'; record?: Allowance }
  | null;
type Key = 'allowances' | 'expenses';

/** Light tap feedback. Silently does nothing where vibration isn't available. */
const buzz = () => void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});

interface Props {
  boot: { data: AppData; warning: string | null };
  initialTheme: ThemeId;
}

export default function App({ boot, initialTheme }: Props) {
  const [data, setData] = useState(boot.data);
  const [view, setView] = useState<View>('home');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [notice, setNotice] = useState<Notice | null>(boot.warning ? { id: 0, kind: 'error', text: boot.warning } : null);
  const today = useToday();
  const [theme, setTheme] = useState(initialTheme);

  function pickTheme(id: ThemeId) {
    setTheme(id);
    applyTheme(id);
    saveTheme(id);
    buzz();
  }

  const notify = useCallback(
    (kind: NoticeKind, text: string, action?: Notice['action']) => setNotice({ id: Date.now(), kind, text, action }),
    [],
  );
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

  function upsert<K extends Key>(key: K, record: AppData[K][number]) {
    setData((d) => {
      const list = d[key] as { id: string }[];
      const next = list.some((r) => r.id === record.id) ? list.map((r) => (r.id === record.id ? record : r)) : [...list, record];
      return { ...d, [key]: next };
    });
  }

  const drop = (key: Key, id: string) => setData((d) => ({ ...d, [key]: (d[key] as { id: string }[]).filter((r) => r.id !== id) }));

  /** Deletes at once and offers Undo, instead of an "Are you sure?" dialog. */
  function remove(key: Key, record: Allowance | Expense) {
    drop(key, record.id);
    setSheet(null);
    buzz();
    notify('success', `Deleted ${formatPeso(record.amount)} ${key === 'expenses' ? 'expense' : 'allowance'}.`, {
      label: 'Undo',
      run: () => upsert(key, record),
    });
  }

  const lastAllowance = newestFirst(data.allowances)[0] as Allowance | undefined;

  /** One tap: same amount and note as the latest allowance, dated today. */
  function repeatAllowance() {
    if (!lastAllowance) return;
    const record: Allowance = { ...lastAllowance, id: newId(), date: today, createdAt: Date.now() };
    upsert('allowances', record);
    setSheet(null);
    buzz();
    notify('success', `Added ${formatPeso(record.amount)} allowance.`, { label: 'Undo', run: () => drop('allowances', record.id) });
  }

  const editExpense = (e: Expense) => setSheet({ kind: 'expense', record: e });
  const editAllowance = (a: Allowance) => setSheet({ kind: 'allowance', record: a });
  const screen = { data, today, editExpense, editAllowance, lastAllowance, repeatAllowance };

  return (
    <div className="app">
      <header className="topbar">
        <span className="wordmark" aria-label="monii">
          monii
        </span>
        <button type="button" className="mono link" onClick={() => setSheet({ kind: 'settings' })}>
          settings ↗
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
          <button
            key={id}
            type="button"
            className="tab"
            aria-current={view === id ? 'page' : undefined}
            onClick={() => (setView(id), window.scrollTo(0, 0))}
          >
            {label}
            {count !== null && <sup>({count})</sup>}
          </button>
        ))}
        <button type="button" className="fab" aria-label="Add expense or allowance" onClick={() => (buzz(), setSheet({ kind: 'add' }))}>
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
          {lastAllowance && (
            <button type="button" className="btn btn-ghost wide" onClick={repeatAllowance}>
              Repeat last allowance · {formatPeso(lastAllowance.amount)}
            </button>
          )}
          <button type="button" className="btn btn-ghost wide" onClick={() => setSheet(null)}>
            Cancel
          </button>
        </Modal>
      )}

      {sheet?.kind === 'expense' && (
        <Modal
          title={sheet.record ? 'Edit expense' : sheet.saved ? `New expense · ${sheet.saved} saved` : 'New expense'}
          onClose={() => setSheet(null)}
        >
          <ExpenseForm
            key={sheet.saved ?? 0} // remount = blank form for the next expense
            initial={sheet.record}
            today={sheet.date ?? today}
            categories={data.categories}
            onCancel={() => setSheet(null)}
            onSave={(e) => {
              upsert('expenses', e);
              setSheet(null);
              buzz();
              notify('success', sheet.record ? 'Expense updated.' : `Expense of ${formatPeso(e.amount)} saved.`);
            }}
            onSaveAnother={(e) => {
              upsert('expenses', e);
              buzz();
              setSheet({ kind: 'expense', date: e.date, saved: (sheet.saved ?? 0) + 1 });
            }}
          />
          {sheet.record && <DeleteButton onClick={() => remove('expenses', sheet.record!)} />}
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
              buzz();
              notify('success', sheet.record ? 'Allowance updated.' : `Allowance of ${formatPeso(a.amount)} added.`);
            }}
          />
          {sheet.record && <DeleteButton onClick={() => remove('allowances', sheet.record!)} />}
        </Modal>
      )}

      {sheet?.kind === 'settings' && (
        <Modal title="Settings" onClose={() => setSheet(null)}>
          <ThemePicker value={theme} onChange={pickTheme} />
          <Categories data={data} onChange={(categories) => setData((d) => ({ ...d, categories }))} />
          <section className="settings-section">
            <h3 className="mono">backup</h3>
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
          </section>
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
  lastAllowance?: Allowance;
  repeatAllowance: () => void;
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function Home({ data, today, editExpense, editAllowance, lastAllowance, repeatAllowance }: ScreenProps) {
  const s = dashboardSummary(data, today);
  const over = s.remaining < 0;
  const pace = dailyPace(s.remaining, today);

  const weekExpenses = filterByRange(data.expenses, s.week);
  const byCategory = data.categories
    .map((c) => ({ c, amount: sumAmounts(weekExpenses.filter((e) => e.category === c)) }))
    .filter((x) => x.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const topCategory = Math.max(1, ...byCategory.map((x) => x.amount));

  // This week vs last week, compared up to the same weekday so a Tuesday isn't measured against a full week.
  const thisWeek = dailyTotals(data.expenses, s.week.from);
  const lastWeek = dailyTotals(data.expenses, addDays(s.week.from, -7));
  const todayIndex = 7 - pace.daysLeft;
  const upToToday = (days: number[]) => days.slice(0, todayIndex + 1).reduce((t, n) => t + n, 0);
  const diff = upToToday(thisWeek) - upToToday(lastWeek);
  const topDay = Math.max(1, ...thisWeek, ...lastWeek);

  return (
    <>
      <section className={`hero${over ? ' hero-over' : ''}`} aria-label="Remaining this week">
        <span className="hero-word" aria-hidden="true">
          monii
        </span>
        <p className="mono hero-label">{over ? 'overspent' : 'left to spend'} · this week</p>
        <p className="hero-amount">{formatPeso(s.remaining)}</p>
        {s.remaining > 0 && (
          <p className="hero-pace">
            ≈ {formatPeso(pace.perDay)} a day · {pace.daysLeft} {pace.daysLeft === 1 ? 'day' : 'days'} left
          </p>
        )}
        <p className="mono hero-meta">
          {formatPeso(s.weekAllowance)} in − {formatPeso(s.weekExpenses)} out
          <br />
          {formatRange(s.week)}
        </p>
        {s.weekAllowance === 0 && lastAllowance && (
          <button type="button" className="hero-btn" onClick={repeatAllowance}>
            + Add this week’s {formatPeso(lastAllowance.amount)}
          </button>
        )}
      </section>

      <div className="stats">
        <Stat label="spent · week" value={formatPeso(s.weekExpenses)} />
        <Stat label={`spent · ${formatMonth(today).split(' ')[0].toLowerCase()}`} value={formatPeso(s.monthExpenses)} />
      </div>

      <Title>Vs last week</Title>
      <div
        className="week-chart"
        role="img"
        aria-label={`Spending per day, this week against last week. ${formatPeso(Math.abs(diff))} ${diff <= 0 ? 'less' : 'more'} than last week by this day.`}
      >
        {DAY_LETTERS.map((letter, i) => (
          <div key={i} className={`day${i === todayIndex ? ' today' : ''}`}>
            <div className="pair">
              <span className="b last" style={{ height: `${(lastWeek[i] / topDay) * 100}%` }} />
              <span className="b now" style={{ height: `${(thisWeek[i] / topDay) * 100}%` }} />
            </div>
            <span className="mono">{letter}</span>
          </div>
        ))}
      </div>
      <p className="mono chart-note">
        <span className="key now" /> this week <span className="key last" /> last week ·{' '}
        {diff === 0 ? 'same as' : `${formatPeso(Math.abs(diff))} ${diff < 0 ? 'less' : 'more'} than`} last week by this day
      </p>

      <Title count={weekExpenses.length}>This week</Title>
      {byCategory.length ? (
        <ul className="bars">
          {byCategory.map(({ c, amount }) => (
            <li key={c}>
              <div className="bar-head">
                <span>{c}</span>
                <span className="mono">{formatPeso(amount)}</span>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${(amount / topCategory) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty mono">No spending yet this week.</p>
      )}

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
  const [picked, setPicked] = useState('All');
  const [query, setQuery] = useState('');

  const category = picked === 'All' || data.categories.includes(picked) ? picked : 'All';
  const range = mode === 'week' ? weekRange(anchor) : mode === 'month' ? monthRange(anchor) : {};
  const needle = query.trim().toLowerCase();
  const shown = newestFirst(filterExpenses(data.expenses, range, category)).filter(
    (e) => !needle || [e.description, e.notes, e.category].some((t) => t.toLowerCase().includes(needle)),
  );
  const label = mode === 'week' ? formatRange(weekRange(anchor)) : mode === 'month' ? formatMonth(anchor) : 'All time';
  const step = (n: number) => setAnchor(mode === 'week' ? addDays(anchor, n * 7) : addMonths(anchor, n));

  return (
    <>
      <Title count={data.expenses.length}>Spending</Title>
      <input
        type="search"
        className="search"
        placeholder="Search description, notes, category"
        aria-label="Search expenses"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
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
        {['All', ...data.categories].map((c) => (
          <button key={c} type="button" className="pill" aria-pressed={category === c} onClick={() => setPicked(c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="total">
        <span className="mono">{shown.length} expense(s)</span>
        <span className="total-amount">{formatPeso(sumAmounts(shown))}</span>
      </div>

      <List empty={data.expenses.length ? 'No expenses match.' : 'No expenses yet. Tap + to add one.'}>
        {shown.map((e) => (
          <Row key={e.id} date={e.date} title={e.description || e.category} sub={e.category} amount={e.amount} onClick={() => editExpense(e)} />
        ))}
      </List>
    </>
  );
}

function AllowanceList({ data, today, editAllowance, lastAllowance, repeatAllowance }: ScreenProps) {
  const month = monthRange(today);
  return (
    <>
      <Title count={data.allowances.length}>Allowance</Title>
      <div className="stats">
        <Stat label="this week" value={formatPeso(totalInRange(data.allowances, weekRange(today)))} />
        <Stat label={formatMonth(month.from).toLowerCase()} value={formatPeso(totalInRange(data.allowances, month))} />
      </div>
      {lastAllowance && (
        <button type="button" className="btn btn-ghost" onClick={repeatAllowance}>
          Repeat {formatPeso(lastAllowance.amount)} · dated today
        </button>
      )}
      <List empty="No allowance yet. Tap + to add this week's allowance.">
        {newestFirst(data.allowances).map((a) => (
          <Row key={a.id} date={a.date} title={a.notes || 'Allowance'} sub="Allowance" amount={a.amount} isIn onClick={() => editAllowance(a)} />
        ))}
      </List>
    </>
  );
}

// ---- Settings: colours -------------------------------------------------------------

function ThemePicker({ value, onChange }: { value: ThemeId; onChange: (id: ThemeId) => void }) {
  return (
    <fieldset className="settings-section">
      <legend className="mono">
        colours
      </legend>
      <div className="themes">
        {THEMES.map((t) => (
          <label key={t.id} className="theme-opt">
            <input type="radio" name="theme" value={t.id} checked={value === t.id} onChange={() => onChange(t.id)} />
            {/* data-theme on the card previews that palette's own colours */}
            <span className="theme-card" data-theme={t.id}>
              <span className="theme-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {t.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// ---- Settings: categories ----------------------------------------------------------

function Categories({ data, onChange }: { data: AppData; onChange: (categories: string[]) => void }) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  function add(e: FormEvent) {
    e.preventDefault();
    const error = categoryNameError(name, data.categories);
    setMessage(error ?? '');
    if (error) return;
    onChange([...data.categories, name.trim()]);
    setName('');
    buzz();
  }

  function removeCategory(c: string) {
    // Only unused categories can go, so no expense or subscription is ever left without one.
    const uses = data.expenses.filter((e) => e.category === c).length + data.subscriptions.filter((s) => s.category === c).length;
    if (uses) return setMessage(`${uses} record(s) use “${c}”, so it can’t be removed.`);
    if (data.categories.length === 1) return setMessage('Keep at least one category.');
    onChange(data.categories.filter((x) => x !== c));
    setMessage('');
  }

  return (
    <section className="settings-section">
      <h3 className="mono">categories</h3>
      <ul className="cat-list">
        {data.categories.map((c) => (
          <li key={c} className="cat">
            <span>{c}</span>
            <button type="button" aria-label={`Remove ${c}`} onClick={() => removeCategory(c)}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <form className="cat-add" onSubmit={add} noValidate>
        <input
          aria-label="New category name"
          placeholder="New category"
          maxLength={MAX_CATEGORY_LENGTH}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          Add
        </button>
      </form>
      {message && (
        <p className="field-error" role="alert">
          {message}
        </p>
      )}
    </section>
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
