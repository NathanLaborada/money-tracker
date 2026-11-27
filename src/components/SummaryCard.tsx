import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: string;
  hint?: ReactNode;
  tone?: 'default' | 'positive' | 'danger';
}

export default function SummaryCard({ label, value, hint, tone = 'default' }: Props) {
  return (
    <section className={`card summary-card tone-${tone}`} aria-label={label}>
      <p className="summary-label">{label}</p>
      <p className="summary-value">{value}</p>
      {hint && <p className="summary-hint">{hint}</p>}
    </section>
  );
}
