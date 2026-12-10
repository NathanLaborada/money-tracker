import type { ReactNode } from 'react';
import type { Expense } from '../types';
import { formatPeso } from '../utils/currency';
import { formatDate } from '../utils/dateUtils';
import { EmptyState } from './Field';

interface Props {
  expenses: Expense[];
  empty: ReactNode;
  onEdit: (e: Expense) => void;
  onDelete: (e: Expense) => void;
}

const DEFAULT_TONES = ['transport', 'food', 'personal-stuff'];

/** Default categories keep their own colour; custom ones get one of four, picked from the name so it never changes. */
export function categoryClass(c: string): string {
  const slug = c.toLowerCase().replace(/\s+/g, '-');
  if (DEFAULT_TONES.includes(slug)) return `badge cat-${slug}`;
  const hash = [...slug].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 0);
  return `badge cat-tone-${hash % 4}`;
}

export default function ExpenseTable({ expenses, empty, onEdit, onDelete }: Props) {
  if (!expenses.length) return <>{empty}</>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Description</th>
            <th scope="col">Category</th>
            <th scope="col" className="num">Amount</th>
            <th scope="col" className="actions-col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {expenses.map((e) => {
            const what = `${e.description || e.category} on ${formatDate(e.date)}`;
            return (
              <tr key={e.id}>
                <td className="nowrap">{formatDate(e.date)}</td>
                <td>
                  {e.description || <span className="muted">—</span>}
                  {e.notes && <div className="sub">{e.notes}</div>}
                </td>
                <td>
                  <span className={categoryClass(e.category)}>{e.category}</span>
                </td>
                <td className="num">{formatPeso(e.amount)}</td>
                <td className="actions">
                  <button type="button" className="btn-link" onClick={() => onEdit(e)} aria-label={`Edit ${what}`}>
                    Edit
                  </button>
                  <button type="button" className="btn-link danger" onClick={() => onDelete(e)} aria-label={`Delete ${what}`}>
                    Delete
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function NoExpenses({ filtered }: { filtered: boolean }) {
  return filtered ? (
    <EmptyState title="No expenses match these filters">Try a different week, month, date range or category.</EmptyState>
  ) : (
    <EmptyState title="No expenses yet">Click “+ Add Expense” to record your first purchase.</EmptyState>
  );
}
