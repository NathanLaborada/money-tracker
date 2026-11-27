import type { Subscription } from '../types';
import { dueStatus, monthlyCost } from '../utils/calculations';
import { formatPeso } from '../utils/currency';
import { formatDate } from '../utils/dateUtils';
import { EmptyState } from './Field';

interface Props {
  subscriptions: Subscription[];
  today: string;
  onPay: (s: Subscription) => void;
  onEdit: (s: Subscription) => void;
  onDelete: (s: Subscription) => void;
}

const STATUS_LABEL = { paused: 'Paused', overdue: 'Overdue', soon: 'Due soon', later: 'Active' } as const;
const PER = { Weekly: 'week', Monthly: 'month', Yearly: 'year' } as const;

export default function SubscriptionTable({ subscriptions, today, onPay, onEdit, onDelete }: Props) {
  if (!subscriptions.length) {
    return <EmptyState title="No subscriptions yet">Click “+ Add Subscription” to track a recurring payment like Spotify or Netflix.</EmptyState>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Subscription</th>
            <th scope="col" className="num">Amount</th>
            <th scope="col" className="num">≈ Monthly</th>
            <th scope="col">Next due</th>
            <th scope="col">Status</th>
            <th scope="col" className="actions-col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {subscriptions.map((s) => {
            const status = dueStatus(s, today);
            return (
              <tr key={s.id} className={s.active ? undefined : 'paused'}>
                <td>
                  <span className="strong">{s.name}</span>
                  <div className="sub">
                    {s.category}
                    {s.notes && ` · ${s.notes}`}
                  </div>
                </td>
                <td className="num">
                  {formatPeso(s.amount)} <span className="muted">/ {PER[s.cycle]}</span>
                </td>
                <td className="num">{formatPeso(monthlyCost(s))}</td>
                <td className="nowrap">{formatDate(s.nextDue)}</td>
                <td>
                  <span className={`badge status-${status}`}>{STATUS_LABEL[status]}</span>
                </td>
                <td className="actions">
                  {s.active && (
                    <button type="button" className="btn-link" onClick={() => onPay(s)} aria-label={`Mark ${s.name} as paid`}>
                      Mark paid
                    </button>
                  )}
                  <button type="button" className="btn-link" onClick={() => onEdit(s)} aria-label={`Edit ${s.name}`}>
                    Edit
                  </button>
                  <button type="button" className="btn-link danger" onClick={() => onDelete(s)} aria-label={`Delete ${s.name}`}>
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
