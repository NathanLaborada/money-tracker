import { useRef, useState, type FormEvent } from 'react';
import type { Investment } from '../types';
import { AMOUNT_ERROR, centavosToInput, parseAmount } from '../utils/currency';
import { isValidISODate } from '../utils/dateUtils';
import { newId } from '../utils/storage';
import { DATE_ERROR, Field, FormActions, type FormErrors } from './Field';

interface Props {
  initial?: Investment;
  today: string;
  /** Existing names, offered as suggestions so repeat contributions group together in the chart. */
  knownNames: string[];
  onSave: (investment: Investment) => void;
  onCancel: () => void;
}

export default function InvestmentForm({ initial, today, knownNames, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? centavosToInput(initial.amount) : '');
  const [date, setDate] = useState(initial?.date ?? today);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const submitted = useRef(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (submitted.current) return;
    const cents = parseAmount(amount);
    const next: FormErrors = {};
    if (!name.trim()) next.name = 'Enter an investment name.';
    if (cents === null) next.amount = AMOUNT_ERROR;
    if (!isValidISODate(date)) next.date = DATE_ERROR;
    setErrors(next);
    if (cents === null || next.name || next.date) return;

    submitted.current = true;
    setSaving(true);
    onSave({
      id: initial?.id ?? newId(),
      name: name.trim(),
      amount: cents,
      date,
      notes: notes.trim(),
      createdAt: initial?.createdAt ?? Date.now(),
    });
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field id="investment-name" label="Investment name" error={errors.name}>
        <input
          id="investment-name"
          list="investment-names"
          maxLength={80}
          placeholder="e.g. Index Fund, Company Stock"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? 'investment-name-error' : undefined}
        />
        <datalist id="investment-names">
          {knownNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </Field>
      <div className="field-row">
        <Field id="investment-amount" label="Amount invested (₱)" error={errors.amount}>
          <input
            id="investment-amount"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={!!errors.amount}
            aria-describedby={errors.amount ? 'investment-amount-error' : undefined}
          />
        </Field>
        <Field id="investment-date" label="Date invested" error={errors.date}>
          <input
            id="investment-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={!!errors.date}
            aria-describedby={errors.date ? 'investment-date-error' : undefined}
          />
        </Field>
      </div>
      <Field id="investment-notes" label="Notes" optional>
        <textarea id="investment-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormActions saving={saving} onCancel={onCancel} />
    </form>
  );
}
