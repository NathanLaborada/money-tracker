import { useState } from 'react';
import InvestmentForm from '../components/InvestmentForm';
import InvestmentPieChart from '../components/InvestmentPieChart';
import InvestmentTable from '../components/InvestmentTable';
import Modal from '../components/Modal';
import SummaryCard from '../components/SummaryCard';
import type { Investment, PageProps } from '../types';
import { investmentBreakdown, newestFirst, sumAmounts } from '../utils/calculations';
import { formatPercent, formatPeso } from '../utils/currency';
import { formatDate } from '../utils/dateUtils';

export default function Investments({ data, today, actions }: PageProps) {
  const [modal, setModal] = useState<Investment | 'new' | null>(null);

  const slices = investmentBreakdown(data.investments);
  const total = sumAmounts(data.investments);
  const largest = slices[0];

  function save(i: Investment) {
    const editing = modal !== 'new';
    actions.upsert('investments', i);
    setModal(null);
    actions.notify('success', editing ? 'Investment updated.' : `${i.name}: ${formatPeso(i.amount)} recorded.`);
  }

  function remove(i: Investment) {
    if (!window.confirm(`Delete the ${formatPeso(i.amount)} “${i.name}” entry from ${formatDate(i.date)}?\n\nThis cannot be undone.`)) return;
    actions.remove('investments', i.id);
    actions.notify('success', 'Investment deleted.');
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Investments</h1>
          <p className="muted">Amounts you have put in. Not market value or returns.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
            + Add Investment
          </button>
        </div>
      </header>

      <div className="cards cards-3">
        <SummaryCard label="Total Amount Invested" value={formatPeso(total)} hint="Sum of all recorded contributions" />
        <SummaryCard
          label="Recorded Investments"
          value={String(data.investments.length)}
          hint={`${slices.length} distinct investment name(s)`}
        />
        <SummaryCard
          label="Largest Investment"
          value={largest ? largest.name : '—'}
          hint={largest ? `${formatPeso(largest.amount)} · ${formatPercent(largest.share)} of total` : 'No investments yet'}
        />
      </div>

      <section className="card">
        <h2>Distribution</h2>
        <p className="muted small">
          Share of your recorded contributions by investment name. Entries with the same name are combined. This does not show performance
          or current value.
        </p>
        <InvestmentPieChart slices={slices} />
      </section>

      <section className="card">
        <h2>Investment history</h2>
        <InvestmentTable investments={newestFirst(data.investments)} onEdit={setModal} onDelete={remove} />
      </section>

      {modal && (
        <Modal title={modal === 'new' ? 'Add Investment' : 'Edit Investment'} onClose={() => setModal(null)}>
          <InvestmentForm
            initial={modal === 'new' ? undefined : modal}
            today={today}
            knownNames={slices.map((s) => s.name)}
            onSave={save}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
    </>
  );
}
