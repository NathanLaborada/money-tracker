import { useState } from 'react';
import ExpenseForm from '../components/ExpenseForm';
import ExpenseTable, { NoExpenses } from '../components/ExpenseTable';
import Modal from '../components/Modal';
import SummaryCard from '../components/SummaryCard';
import type { Category, Expense, PageProps } from '../types';
import { filterExpenses, newestFirst, sumAmounts, type RangeFilter } from '../utils/calculations';
import { formatPeso, plural } from '../utils/currency';
import { addDays, addMonths, formatDate, formatMonth, formatRange, isValidISODate, monthRange, weekRange } from '../utils/dateUtils';

type Mode = 'week' | 'month' | 'custom' | 'all';

export default function Expenses({ data, today, actions }: PageProps) {
  const [modal, setModal] = useState<Expense | 'new' | null>(null);
  const [mode, setMode] = useState<Mode>('week');
  const [anchor, setAnchor] = useState(today); // any day inside the selected week / month
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [category, setCategory] = useState<Category | 'All'>('All');

  const rangeError = mode === 'custom' && from && to && from > to ? 'The start date is after the end date.' : '';
  const range: RangeFilter =
    mode === 'week' ? weekRange(anchor) : mode === 'month' ? monthRange(anchor) : mode === 'custom' ? { from, to } : {};
  const shown = rangeError ? [] : newestFirst(filterExpenses(data.expenses, range, category));

  // Weekly / monthly totals follow the selected period (and category filter).
  const ref = mode === 'custom' ? from || to || today : anchor;
  const week = weekRange(ref);
  const month = monthRange(ref);
  const weekTotal = sumAmounts(filterExpenses(data.expenses, week, category));
  const monthTotal = sumAmounts(filterExpenses(data.expenses, month, category));
  const categoryNote = category === 'All' ? '' : ` · ${category} only`;
  const filtered = mode !== 'all' || category !== 'All';

  function save(e: Expense) {
    const editing = modal !== 'new';
    actions.upsert('expenses', e);
    setModal(null);
    actions.notify('success', editing ? 'Expense updated.' : `Expense of ${formatPeso(e.amount)} saved.`);
  }

  function remove(e: Expense) {
    const what = e.description ? `“${e.description}”` : `${e.category} expense`;
    if (!window.confirm(`Delete ${what} of ${formatPeso(e.amount)} on ${formatDate(e.date)}?\n\nThis cannot be undone.`)) return;
    actions.remove('expenses', e.id);
    actions.notify('success', 'Expense deleted.');
  }

  const step = (n: number) => setAnchor(mode === 'week' ? addDays(anchor, n * 7) : addMonths(anchor, n));

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Expenses</h1>
          <p className="muted">Every expense, newest first. Filter by period and category.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
            + Add Expense
          </button>
        </div>
      </header>

      <section className="card filters" aria-label="Filters">
        <div className="segmented" role="group" aria-label="Period">
          {(['week', 'month', 'custom', 'all'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={mode === m ? 'active' : ''}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {{ week: 'Week', month: 'Month', custom: 'Date range', all: 'All time' }[m]}
            </button>
          ))}
        </div>

        <div className="filter-controls">
          {(mode === 'week' || mode === 'month') && (
            <div className="stepper">
              <button type="button" className="btn btn-ghost" onClick={() => step(-1)} aria-label={`Previous ${mode}`}>
                ‹
              </button>
              {mode === 'week' ? (
                <label className="inline-field">
                  <span className="sr-only">Any day in the week</span>
                  <input type="date" value={anchor} onChange={(e) => isValidISODate(e.target.value) && setAnchor(e.target.value)} />
                </label>
              ) : (
                <label className="inline-field">
                  <span className="sr-only">Month</span>
                  <input
                    type="month"
                    value={anchor.slice(0, 7)}
                    onChange={(e) => isValidISODate(`${e.target.value}-01`) && setAnchor(`${e.target.value}-01`)}
                  />
                </label>
              )}
              <button type="button" className="btn btn-ghost" onClick={() => step(1)} aria-label={`Next ${mode}`}>
                ›
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setAnchor(today)}>
                {mode === 'week' ? 'This week' : 'This month'}
              </button>
            </div>
          )}
          {mode === 'custom' && (
            <div className="stepper">
              <label className="inline-field">
                From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="inline-field">
                To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </label>
            </div>
          )}
          <label className="inline-field">
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value as Category | 'All')}>
              <option value="All">All categories</option>
              {data.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="muted filter-summary">
          {mode === 'week' && `Showing ${formatRange(week)}`}
          {mode === 'month' && `Showing ${formatMonth(anchor)}`}
          {mode === 'custom' && (from || to ? `Showing ${from ? formatDate(from) : 'the beginning'} – ${to ? formatDate(to) : 'today and later'}` : 'Pick a start and/or end date')}
          {mode === 'all' && 'Showing every recorded expense'}
          {categoryNote}
        </p>
        {rangeError && (
          <p className="field-error" role="alert">
            {rangeError}
          </p>
        )}
      </section>

      <div className="cards cards-3">
        <SummaryCard label="Weekly Total" value={formatPeso(weekTotal)} hint={`${formatRange(week)}${categoryNote}`} />
        <SummaryCard label="Monthly Total" value={formatPeso(monthTotal)} hint={`${formatMonth(month.from)}${categoryNote}`} />
        <SummaryCard label="Shown Below" value={formatPeso(sumAmounts(shown))} hint={plural(shown.length, 'expense')} />
      </div>

      <section className="card">
        <h2>Expense history</h2>
        <ExpenseTable expenses={shown} empty={<NoExpenses filtered={filtered && data.expenses.length > 0} />} onEdit={setModal} onDelete={remove} />
      </section>

      {modal && (
        <Modal title={modal === 'new' ? 'Add Expense' : 'Edit Expense'} onClose={() => setModal(null)}>
          <ExpenseForm initial={modal === 'new' ? undefined : modal} today={today} categories={data.categories} onSave={save} onCancel={() => setModal(null)} />
        </Modal>
      )}
    </>
  );
}
