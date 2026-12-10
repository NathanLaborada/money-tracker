import { useState } from 'react';
import Modal from '../components/Modal';
import SubscriptionForm from '../components/SubscriptionForm';
import SubscriptionTable from '../components/SubscriptionTable';
import SummaryCard from '../components/SummaryCard';
import type { PageProps, Subscription } from '../types';
import { nextDueDate, sortSubscriptions, subscriptionSummary } from '../utils/calculations';
import { formatPeso } from '../utils/currency';
import { formatDate } from '../utils/dateUtils';
import { newId } from '../utils/storage';

export default function Subscriptions({ data, today, actions }: PageProps) {
  const [modal, setModal] = useState<Subscription | 'new' | null>(null);
  const s = subscriptionSummary(data.subscriptions, today);

  function save(sub: Subscription) {
    const editing = modal !== 'new';
    actions.upsert('subscriptions', sub);
    setModal(null);
    actions.notify('success', editing ? 'Subscription updated.' : `${sub.name} added.`);
  }

  function remove(sub: Subscription) {
    if (!window.confirm(`Delete the “${sub.name}” subscription?\n\nPayments already recorded as expenses are kept. This cannot be undone.`)) return;
    actions.remove('subscriptions', sub.id);
    actions.notify('success', 'Subscription deleted.');
  }

  function markPaid(sub: Subscription) {
    const next = nextDueDate(sub.nextDue, sub.cycle);
    const ok = window.confirm(
      `Record a ${formatPeso(sub.amount)} payment for “${sub.name}”?\n\n` +
        `This adds a ${sub.category} expense dated today and moves the next due date to ${formatDate(next)}.`,
    );
    if (!ok) return;
    actions.upsert('expenses', {
      id: newId(),
      amount: sub.amount,
      category: sub.category,
      date: today,
      description: `${sub.name} subscription`,
      notes: `${sub.cycle} charge due ${formatDate(sub.nextDue)}`,
      createdAt: Date.now(),
    });
    actions.upsert('subscriptions', { ...sub, nextDue: next });
    actions.notify('success', `${sub.name} payment recorded. Next due ${formatDate(next)}.`);
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Subscriptions</h1>
          <p className="muted">Recurring payments. Mark one as paid to record it as an expense.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
            + Add Subscription
          </button>
        </div>
      </header>

      {s.overdue > 0 && (
        <div className="alert alert-danger" role="alert">
          {s.overdue === 1 ? '1 subscription is' : `${s.overdue} subscriptions are`} past the due date. Mark {s.overdue === 1 ? 'it' : 'them'} as paid, or update the due date.
        </div>
      )}

      <div className="cards cards-3">
        <SummaryCard label="Monthly Cost" value={`≈ ${formatPeso(s.monthly)}`} hint="Active subscriptions converted to a monthly amount" />
        <SummaryCard label="Yearly Cost" value={formatPeso(s.yearly)} hint="What active subscriptions cost over 12 months" />
        <SummaryCard
          label="Active Subscriptions"
          value={String(s.active)}
          hint={`${s.dueSoon} due in the next 7 days · ${s.paused} paused`}
        />
      </div>

      <section className="card">
        <h2>Your subscriptions</h2>
        <SubscriptionTable
          subscriptions={sortSubscriptions(data.subscriptions)}
          today={today}
          onPay={markPaid}
          onEdit={setModal}
          onDelete={remove}
        />
      </section>

      {modal && (
        <Modal title={modal === 'new' ? 'Add Subscription' : 'Edit Subscription'} onClose={() => setModal(null)}>
          <SubscriptionForm initial={modal === 'new' ? undefined : modal} today={today} categories={data.categories} onSave={save} onCancel={() => setModal(null)} />
        </Modal>
      )}
    </>
  );
}
