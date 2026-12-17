// Phone app: allowance + spending only. Money math, forms, validation and backup logic are shared
// with the laptop app in ../src; this file is just the mobile screens.
import { App as Native } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode, type SetStateAction, type TouchEvent } from 'react';
import AllowanceForm from '../src/components/AllowanceForm';
import DataBackup from '../src/components/DataBackup';
import ExpenseForm from '../src/components/ExpenseForm';
import Modal from '../src/components/Modal';
import Toast, { type Notice } from '../src/components/Toast';
import { MAX_CATEGORY_LENGTH, type Allowance, type AppData, type Expense, type NoticeKind } from '../src/types';
import { useToday } from '../src/useToday';
import {
  carryOver, dailyPace, dailyTotals, dashboardSummary, filterByRange, filterExpenses, newestFirst, recentActivity, sumAmounts, totalInRange,
  type CarryPeriod,
} from '../src/utils/calculations';
import { formatPeso, plural } from '../src/utils/currency';
import { addDays, addMonths, formatDate, formatMonth, formatRange, monthRange, weekRange } from '../src/utils/dateUtils';
import { categoryNameError, newId } from '../src/utils/storage';
import {
  applyFont, applyTheme, CARRY_PERIODS, FONTS, loadData, MAIN, MAX_PROFILE_NAME, removeProfileData, savePrefs, saveData, saveProfiles, saveTheme,
  shareBackup, THEMES, type Prefs, type Profile, type Profiles, type ThemeId,
} from './store';

type View = 'home' | 'spending' | 'allowance';
const VIEWS: View[] = ['home', 'spending', 'allowance']; // tab order, also the swipe order
type Slide = 'next' | 'prev' | null;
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
  initialPrefs: Prefs;
  initialProfiles: Profiles;
}

export default function App({ boot, initialTheme, initialPrefs, initialProfiles }: Props) {
  // The data and the profile it belongs to change together, so a save can never land in the wrong profile.
  const [wallet, setWallet] = useState({ id: initialProfiles.active, data: boot.data });
  const data = wallet.data;
  const setData = useCallback(
    (next: SetStateAction<AppData>) => setWallet((w) => ({ ...w, data: typeof next === 'function' ? next(w.data) : next })),
    [],
  );
  const [profiles, setProfiles] = useState(initialProfiles);
  const profile = profiles.list.find((p) => p.id === wallet.id) ?? profiles.list[0];
  const [view, setView] = useState<View>('home');
  const [slide, setSlide] = useState<Slide>(null);
  const [prefs, setPrefs] = useState(initialPrefs);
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

  function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    savePrefs(next);
    if (key === 'font') applyFont(next.font);
    buzz();
  }

  function go(next: View, how: Slide = null) {
    setView(next);
    setSlide(how);
    window.scrollTo(0, 0);
  }

  // Swipe between tabs: the page follows the finger, then the next tab slides in from that side.
  const mainRef = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number; dx: number; axis?: 'x' | 'y' } | null>(null);
  const step = (dx: number) => VIEWS[VIEWS.indexOf(view) + (dx < 0 ? 1 : -1)]; // swipe left = next tab
  const swipe = {
    onTouchStart(e: TouchEvent) {
      // Leave sideways-scrolling rows (category pills) and text fields alone.
      const skip = !prefs.swipe || (e.target as Element).closest('.scroll, input, textarea, select');
      touch.current = skip ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0 };
    },
    onTouchMove(e: TouchEvent) {
      const t = touch.current;
      if (!t || !mainRef.current) return;
      const dx = e.touches[0].clientX - t.x;
      const dy = e.touches[0].clientY - t.y;
      t.axis ??= Math.abs(dx) > 10 ? 'x' : Math.abs(dy) > 10 ? 'y' : undefined;
      if (t.axis !== 'x') return;
      t.dx = step(dx) ? dx : dx * 0.25; // rubber-band at the first/last tab
      mainRef.current.style.transition = 'none';
      mainRef.current.style.transform = `translateX(${t.dx}px)`;
    },
    onTouchCancel() {
      touch.current = null;
      mainRef.current?.style.removeProperty('transform');
      mainRef.current?.style.removeProperty('transition');
    },
    onTouchEnd() {
      const t = touch.current;
      swipe.onTouchCancel(); // snaps back (CSS transition) unless we move on
      if (!t || t.axis !== 'x') return;
      const target = Math.abs(t.dx) > 70 ? step(t.dx) : undefined;
      if (target) {
        buzz();
        go(target, t.dx < 0 ? 'next' : 'prev');
      }
    },
  };

  const notify = useCallback(
    (kind: NoticeKind, text: string, action?: Notice['action']) => setNotice({ id: Date.now(), kind, text, action }),
    [],
  );
  const dismiss = useCallback(() => setNotice(null), []);

  // Auto-save after every change.
  useEffect(() => {
    saveData(wallet.data, wallet.id).then((ok) => ok || notify('error', 'Could not save to phone storage. Your latest change may be lost.'));
  }, [wallet, notify]);

  function updateProfiles(next: Profiles) {
    setProfiles(next);
    saveProfiles(next);
  }

  /** Loads another profile's data. Settings closes first so the toast is visible. */
  async function switchProfile(id: string, list = profiles.list) {
    const boot = id === wallet.id ? { data, warning: null } : await loadData(id);
    setWallet({ id, data: boot.data });
    updateProfiles({ active: id, list });
    setSheet(null);
    buzz();
    notify(boot.warning ? 'error' : 'success', boot.warning ?? `Switched to ${list.find((p) => p.id === id)!.name}.`);
  }

  function addProfile(name: string) {
    const p: Profile = { id: newId(), name, carry: 'off' };
    switchProfile(p.id, [...profiles.list, p]); // nothing saved under the new id yet, so it starts empty
  }

  const setCarry = (carry: CarryPeriod) => (buzz(), updateProfiles({ ...profiles, list: profiles.list.map((p) => (p.id === profile.id ? { ...p, carry } : p)) }));

  /** Deletes the open profile (never Main) and goes back to Main, with Undo instead of an "Are you sure?". */
  async function deleteProfile() {
    const gone = profile;
    const snapshot = data;
    const index = profiles.list.indexOf(gone);
    await switchProfile(MAIN, profiles.list.filter((p) => p.id !== gone.id));
    await removeProfileData(gone.id);
    notify('success', `Deleted profile “${gone.name}”.`, {
      label: 'Undo',
      run: () => {
        saveData(snapshot, gone.id);
        setProfiles((ps) => {
          const list = [...ps.list];
          list.splice(index, 0, gone);
          const next = { ...ps, list };
          saveProfiles(next);
          return next;
        });
      },
    });
  }

  // Android back button: close the sheet, then go Home, then leave the app.
  const nav = useRef({ sheet, view });
  nav.current = { sheet, view };
  useEffect(() => {
    const listener = Native.addListener('backButton', () => {
      if (nav.current.sheet) setSheet(null);
      else if (nav.current.view !== 'home') (setView('home'), setSlide(null));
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
  const screen = { data, today, editExpense, editAllowance, lastAllowance, repeatAllowance, prefs, carry: profile.carry, go };

  return (
    <div className="app">
      <header className="topbar">
        <span className="wordmark" aria-label="monii">
          monii
        </span>
        {profiles.list.length > 1 && (
          <button type="button" className="mono link profile-name" onClick={() => setSheet({ kind: 'settings' })} aria-label={`Profile: ${profile.name}. Open settings to switch.`}>
            {profile.name}
          </button>
        )}
        <button type="button" className="mono link" onClick={() => setSheet({ kind: 'settings' })}>
          settings ↗
        </button>
      </header>

      {/* key remounts on tab change so the slide-in animation replays */}
      <main key={view} ref={mainRef} className={slide ? `slide-${slide}` : undefined} {...swipe}>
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
            onClick={() => go(id)}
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
          <ProfilePicker profiles={profiles.list} active={profile} onSwitch={switchProfile} onAdd={addProfile} onCarry={setCarry} onDelete={deleteProfile} />
          <Preferences prefs={prefs} onChange={setPref} />
          <ThemePicker value={theme} onChange={pickTheme} />
          <Categories data={data} onChange={(categories) => setData((d) => ({ ...d, categories }))} />
          <section className="settings-section">
            <h3 className="mono">backup · {profile.name.toLowerCase()}</h3>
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
  prefs: Prefs;
  carry: CarryPeriod;
  go: (view: View) => void;
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function Home({ data, today, editExpense, editAllowance, lastAllowance, repeatAllowance, prefs, carry: period, go }: ScreenProps) {
  const s = dashboardSummary(data, today);
  const carry = carryOver(data, today, period);
  const remaining = s.remaining + carry;
  const over = remaining < 0;
  const pace = dailyPace(remaining, today);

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
        <p className="hero-amount">{formatPeso(remaining)}</p>
        {remaining > 0 && (
          <p className="hero-pace">
            ≈ {formatPeso(pace.perDay)} a day · {pace.daysLeft} {pace.daysLeft === 1 ? 'day' : 'days'} left
          </p>
        )}
        <p className="mono hero-meta">
          {carry !== 0 && `${formatPeso(carry)} carried + `}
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

      {prefs.allowanceCard && (
        <button type="button" className="panel" onClick={() => go('allowance')}>
          <span className="mono">allowance · this week ↗</span>
          <span className="panel-amount">{formatPeso(s.weekAllowance)}</span>
          <span className="mono panel-meta">
            {formatMonth(today).split(' ')[0].toLowerCase()} {formatPeso(totalInRange(data.allowances, s.month))}
            {period !== 'off' && ` · carried ${formatPeso(carry)}`}
            {lastAllowance && ` · last ${formatPeso(lastAllowance.amount)} on ${formatDate(lastAllowance.date)}`}
          </span>
        </button>
      )}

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
              {/* No bar for days that haven't happened yet. */}
              {i <= todayIndex && <span className="b now" style={{ height: `${(thisWeek[i] / topDay) * 100}%` }} />}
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
      <p className="footnote mono">
        Weeks run Monday–Sunday.{' '}
        {period === 'off'
          ? 'Unused allowance does not carry over.'
          : `Unused allowance (and overspending) from ${CARRY_PERIODS.find((c) => c.id === period)!.span} carries into this week.`}
      </p>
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
        <span className="mono">{plural(shown.length, 'expense')}</span>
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

// ---- Settings: preferences ---------------------------------------------------------

const TOGGLES: { key: 'allowanceCard' | 'swipe'; label: string; hint: string }[] = [
  { key: 'allowanceCard', label: 'Allowance card on Home', hint: 'This week, this month and your last allowance.' },
  { key: 'swipe', label: 'Swipe between tabs', hint: 'Swipe left for Spending, right to go back.' },
];

function Preferences({ prefs, onChange }: { prefs: Prefs; onChange: <K extends keyof Prefs>(key: K, value: Prefs[K]) => void }) {
  return (
    <>
      <section className="settings-section">
        <h3 className="mono">preferences</h3>
        <div>
          {TOGGLES.map((t) => (
            <label key={t.key} className="toggle">
              <span>
                {t.label}
                <small>{t.hint}</small>
              </span>
              <input type="checkbox" role="switch" checked={prefs[t.key]} onChange={(e) => onChange(t.key, e.target.checked)} />
            </label>
          ))}
        </div>
      </section>
      <fieldset className="settings-section">
        <legend className="mono">font</legend>
        <div className="chips">
          {FONTS.map((f) => (
            <label key={f.id} className="chip">
              <input type="radio" name="font" checked={prefs.font === f.id} onChange={() => onChange('font', f.id)} />
              {/* data-font previews each font in its own typeface */}
              <span data-font={f.id}>{f.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

// ---- Settings: profiles -------------------------------------------------------------

interface ProfilePickerProps {
  profiles: Profile[];
  active: Profile;
  onSwitch: (id: string) => void;
  onAdd: (name: string) => void;
  onCarry: (carry: CarryPeriod) => void;
  onDelete: () => void;
}

function ProfilePicker({ profiles, active, onSwitch, onAdd, onCarry, onDelete }: ProfilePickerProps) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  function add(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    const error = !n
      ? 'Type a profile name, like GCash.'
      : n.length > MAX_PROFILE_NAME
        ? `Keep it under ${MAX_PROFILE_NAME + 1} characters.`
        : profiles.some((p) => p.name.toLowerCase() === n.toLowerCase())
          ? 'That profile already exists.'
          : null;
    setMessage(error ?? '');
    if (!error) onAdd(n);
  }

  return (
    <>
      <fieldset className="settings-section">
        <legend className="mono">profiles</legend>
        <div className="chips">
          {profiles.map((p) => (
            <label key={p.id} className="chip">
              <input type="radio" name="profile" checked={p.id === active.id} onChange={() => onSwitch(p.id)} />
              <span>{p.name}</span>
            </label>
          ))}
        </div>
        <p className="mono footnote">Each profile keeps its own money, records and categories, only on this phone.</p>
        <form className="cat-add" onSubmit={add} noValidate>
          <input
            aria-label="New profile name"
            placeholder="New profile, e.g. GCash"
            maxLength={MAX_PROFILE_NAME}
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
      </fieldset>
      <fieldset className="settings-section">
        <legend className="mono">carry over · {active.name.toLowerCase()}</legend>
        <div className="chips">
          {CARRY_PERIODS.map((c) => (
            <label key={c.id} className="chip">
              <input type="radio" name="carry" checked={active.carry === c.id} onChange={() => onCarry(c.id)} />
              <span>{c.label}</span>
            </label>
          ))}
        </div>
        <p className="mono footnote">How far back leftover allowance (or overspending) rolls into this week. All time shows the whole balance.</p>
        {active.id !== MAIN && (
          <button type="button" className="btn btn-danger wide" onClick={onDelete}>
            Delete profile “{active.name}”
          </button>
        )}
      </fieldset>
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
