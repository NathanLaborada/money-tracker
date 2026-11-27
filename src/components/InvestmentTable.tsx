import type { Investment } from '../types';
import { formatPeso } from '../utils/currency';
import { formatDate } from '../utils/dateUtils';
import { EmptyState } from './Field';

interface Props {
  investments: Investment[];
  onEdit: (i: Investment) => void;
  onDelete: (i: Investment) => void;
}

export default function InvestmentTable({ investments, onEdit, onDelete }: Props) {
  if (!investments.length) {
    return <EmptyState title="No investments recorded yet">Click “+ Add Investment” to record money you have invested.</EmptyState>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Investment</th>
            <th scope="col" className="num">Amount Invested</th>
            <th scope="col">Date</th>
            <th scope="col">Notes</th>
            <th scope="col" className="actions-col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {investments.map((i) => (
            <tr key={i.id}>
              <td className="strong">{i.name}</td>
              <td className="num">{formatPeso(i.amount)}</td>
              <td className="nowrap">{formatDate(i.date)}</td>
              <td>{i.notes || <span className="muted">—</span>}</td>
              <td className="actions">
                <button type="button" className="btn-link" onClick={() => onEdit(i)} aria-label={`Edit ${i.name} from ${formatDate(i.date)}`}>
                  Edit
                </button>
                <button type="button" className="btn-link danger" onClick={() => onDelete(i)} aria-label={`Delete ${i.name} from ${formatDate(i.date)}`}>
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
