import type { Allowance } from '../types';
import { formatPeso } from '../utils/currency';
import { formatDate, startOfWeek } from '../utils/dateUtils';
import { EmptyState } from './Field';

interface Props {
  allowances: Allowance[];
  onEdit: (a: Allowance) => void;
  onDelete: (a: Allowance) => void;
}

export default function AllowanceTable({ allowances, onEdit, onDelete }: Props) {
  if (!allowances.length) {
    return <EmptyState title="No allowance recorded yet">Click “+ Add Weekly Allowance” when you receive your allowance.</EmptyState>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Date received</th>
            <th scope="col">Week of</th>
            <th scope="col">Notes</th>
            <th scope="col" className="num">Amount</th>
            <th scope="col" className="actions-col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {allowances.map((a) => (
            <tr key={a.id}>
              <td>{formatDate(a.date)}</td>
              <td className="muted">{formatDate(startOfWeek(a.date))}</td>
              <td>{a.notes || <span className="muted">—</span>}</td>
              <td className="num amount-in">{formatPeso(a.amount)}</td>
              <td className="actions">
                <button type="button" className="btn-link" onClick={() => onEdit(a)} aria-label={`Edit allowance from ${formatDate(a.date)}`}>
                  Edit
                </button>
                <button type="button" className="btn-link danger" onClick={() => onDelete(a)} aria-label={`Delete allowance from ${formatDate(a.date)}`}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
