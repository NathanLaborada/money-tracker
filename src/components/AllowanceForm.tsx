import { useRef, useState, type FormEvent } from 'react';
import type { Allowance } from '../types';
import { AMOUNT_ERROR, centavosToInput, parseAmount } from '../utils/currency';
import { isValidISODate } from '../utils/dateUtils';
import { newId } from '../utils/storage';
import { DATE_ERROR, Field, FormActions, type FormErrors } from './Field';

interface Props {
  initial?: Allowance;
  today: string;
  onSave: (allowance: Allowance) => void;
  onCancel: () => void;
}

export default function AllowanceForm({ initial, today, onSave, onCancel }: Props) {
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
    if (cents === null) next.amount = AMOUNT_ERROR;
    if (!isValidISODate(date)) next.date = DATE_ERROR;
    setErrors(next);
    if (cents === null || next.date) return;

    submitted.current = true;
    setSaving(true);
    onSave({ id: initial?.id ?? newId(), amount: cents, date, notes: notes.trim(), createdAt: initial?.createdAt ?? Date.now() });
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field id="allowance-amount" label="Allowance amount (₱)" error={errors.amount}>
        <input
          id="allowance-amount"
          inputMode="decimal"
          placeholder="0.00"
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-invalid={!!errors.amount}
          aria-describedby={errors.amount ? 'allowance-amount-error' : undefined}
        />
      </Field>
      <Field id="allowance-date" label="Date received" error={errors.date}>
        <input
          id="allowance-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-invalid={!!errors.date}
          aria-describedby={errors.date ? 'allowance-date-error' : undefined}
        />
      </Field>
      <Field id="allowance-notes" label="Notes" optional>
        <textarea id="allowance-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormActions saving={saving} onCancel={onCancel} />
    </form>
  );
}
