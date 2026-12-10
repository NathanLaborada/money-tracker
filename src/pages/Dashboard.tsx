import { useState } from 'react';
import AllowanceForm from '../components/AllowanceForm';
import { categoryClass } from '../components/ExpenseTable';
import AllowanceTable from '../components/AllowanceTable';
import ExpenseForm from '../components/ExpenseForm';
import { EmptyState } from '../components/Field';
import Modal from '../components/Modal';
import SummaryCard from '../components/SummaryCard';
import type { Allowance, Expense, PageProps } from '../types';
import { dashboardSummary, newestFirst, recentActivity } from '../utils/calculations';
import { formatPeso } from '../utils/currency';
import { formatDate, formatMonth, formatRange } from '../utils/dateUtils';

export default function Dashboard({ data, today, actions }: PageProps) {
  const [allowanceModal, setAllowanceModal] = useState<Allowance | 'new' | null>(null);
  const [expenseModal, setExpenseModal] = useState(false);

  const s = dashboardSummary(data, today);
  const activity = recentActivity(data, 8);
  const overspent = s.remaining < 0;

  function saveAllowance(a: Allowance) {
    const editing = allowanceModal !== 'new';
    actions.upsert('allowances', a);
    setAllowanceModal(null);
    actions.notify('success', editing ? 'Allowance updated.' : `Allowance of ${formatPeso(a.amount)} added.`);
  }

  function deleteAllowance(a: Allowance) {
    if (!window.confirm(`Delete the ${formatPeso(a.amount)} allowance received on ${formatDate(a.date)}?\n\nThis cannot be undone.`)) return;
    actions.remove('allowances', a.id);
    actions.notify('success', 'Allowance deleted.');
  }

  function saveExpense(e: Expense) {
    actions.upsert('expenses', e);
    setExpenseModal(false);
    actions.notify('success', `Expense of ${formatPeso(e.amount)} saved.`);
  }

  const remainingHint = overspent
    ? `Overspent by ${formatPeso(-s.remaining)} — ${formatPeso(s.weekAllowance)} allowance, ${formatPeso(s.weekExpenses)} spent`
    : s.weekAllowance === 0
      ? 'No allowance recorded for this week yet.'
      : `${formatPeso(s.weekAllowance)} allowance − ${formatPeso(s.weekExpenses)} spent`;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">This week: {formatRange(s.week)}</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setExpenseModal(true)}>
            + Add Expense
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setAllowanceModal('new')}>
            + Add Weekly Allowance
          </button>
        </div>
      </header>

      {overspent && (
        <div className="alert alert-danger" role="alert">
          You have spent <strong>{formatPeso(-s.remaining)}</strong> more than this week’s recorded allowance.
        </div>
      )}

      <div className="cards">
        <SummaryCard
          label="Left this week"
          value={formatPeso(s.remaining)}
          tone={overspent ? 'danger' : s.remaining > 0 ? 'positive' : 'default'}
          hint={remainingHint}
          meter={s.weekAllowance > 0 ? (overspent ? 1 : s.remaining / s.weekAllowance) : undefined} // share of the allowance left
        />
        <SummaryCard label="Spent this week" value={formatPeso(s.weekExpenses)} hint={formatRange(s.week)} />
        <SummaryCard label="Spent this month" value={formatPeso(s.monthExpenses)} hint={formatMonth(today)} />
        <SummaryCard
          label="Invested (all time)"
          value={formatPeso(s.totalInvested)}
          hint={`${data.investments.length} recorded · tracked separately`}
        />
      </div>
      <p className="footnote">
        Remaining allowance only counts allowance and expenses dated this week (Monday–Sunday). Unused allowance does not carry over to
        next week.
      </p>

      <section className="card">
        <h2>Recent activity</h2>
        {activity.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Description</th>
                  <th scope="col">Type</th>
                  <th scope="col" className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((item) => (
                  <tr key={item.id}>
                    <td className="nowrap">{formatDate(item.date)}</td>
                    <td>{item.label}</td>
                    <td>
                      <span className={item.type === 'Allowance' ? 'badge badge-in' : categoryClass(item.detail)}>
                        {item.type === 'Allowance' ? 'Allowance' : `Expense · ${item.detail}`}
                      </span>
                    </td>
                    <td className={`num ${item.type === 'Allowance' ? 'amount-in' : 'amount-out'}`}>
                      {item.type === 'Allowance' ? '+' : '−'}
                      {formatPeso(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No activity yet">Start by adding your weekly allowance, then record expenses as you spend.</EmptyState>
        )}
      </section>

      <section className="card">
        <h2>Allowance history</h2>
        <AllowanceTable allowances={newestFirst(data.allowances)} onEdit={setAllowanceModal} onDelete={deleteAllowance} />
      </section>

      {allowanceModal && (
        <Modal title={allowanceModal === 'new' ? 'Add Weekly Allowance' : 'Edit Allowance'} onClose={() => setAllowanceModal(null)}>
          <AllowanceForm
            initial={allowanceModal === 'new' ? undefined : allowanceModal}
            today={today}
            onSave={saveAllowance}
            onCancel={() => setAllowanceModal(null)}
          />
        </Modal>
      )}
      {expenseModal && (
        <Modal title="Add Expense" onClose={() => setExpenseModal(false)}>
          <ExpenseForm today={today} categories={data.categories} onSave={saveExpense} onCancel={() => setExpenseModal(false)} />
        </Modal>
      )}
    </>
  );
}
