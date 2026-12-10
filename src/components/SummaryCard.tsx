import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: string;
  hint?: ReactNode;
  tone?: 'default' | 'positive' | 'danger';
  /** 0–1: draws a thin bar under the value (e.g. share of the allowance left). */
  meter?: number;
}

export default function SummaryCard({ label, value, hint, tone = 'default', meter }: Props) {
  return (
    <section className={`card summary-card tone-${tone}`} aria-label={label}>
      <p className="summary-label">{label}</p>
      <p className="summary-value">{value}</p>
      {meter !== undefined && (
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${Math.min(1, Math.max(0, meter)) * 100}%` }} />
        </div>
      )}
      {hint && <p className="summary-hint">{hint}</p>}
    </section>
  );
}
