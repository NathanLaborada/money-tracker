import { useRef, useState, type FormEvent } from 'react';
import { CYCLES, type Category, type Cycle, type Subscription } from '../types';
import { AMOUNT_ERROR, centavosToInput, parseAmount } from '../utils/currency';
import { isValidISODate } from '../utils/dateUtils';
import { newId } from '../utils/storage';
import { DATE_ERROR, Field, FormActions, type FormErrors } from './Field';

interface Props {
  initial?: Subscription;
  today: string;
  categories: Category[];
  onSave: (subscription: Subscription) => void;
  onCancel: () => void;
}

export default function SubscriptionForm({ initial, today, categories, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? centavosToInput(initial.amount) : '');
  const [cycle, setCycle] = useState<Cycle>(initial?.cycle ?? 'Monthly');
  const [nextDue, setNextDue] = useState(initial?.nextDue ?? today);
  const [category, setCategory] = useState<Category>(
    initial?.category ?? (categories.includes('Personal Stuff') ? 'Personal Stuff' : categories[0]),
  );
  const [active, setActive] = useState(initial?.active ?? true);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const submitted = useRef(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (submitted.current) return;
    const cents = parseAmount(amount);
    const next: FormErrors = {};
    if (!name.trim()) next.name = 'Enter a subscription name.';
    if (cents === null) next.amount = AMOUNT_ERROR;
    if (!isValidISODate(nextDue)) next.nextDue = DATE_ERROR;
    setErrors(next);
    if (cents === null || next.name || next.nextDue) return;

    submitted.current = true;
    setSaving(true);
    onSave({
      id: initial?.id ?? newId(),
      name: name.trim(),
      amount: cents,
      cycle,
      nextDue,
      category,
      active,
      notes: notes.trim(),
      createdAt: initial?.createdAt ?? Date.now(),
    });
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field id="sub-name" label="Subscription name" error={errors.name}>
        <input
          id="sub-name"
          maxLength={80}
          placeholder="e.g. Spotify, Netflix, iCloud"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? 'sub-name-error' : undefined}
        />
      </Field>
      <div className="field-row">
        <Field id="sub-amount" label="Amount per charge (₱)" error={errors.amount}>
          <input
            id="sub-amount"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={!!errors.amount}
            aria-describedby={errors.amount ? 'sub-amount-error' : undefined}
          />
        </Field>
        <Field id="sub-cycle" label="Billing cycle">
          <select id="sub-cycle" value={cycle} onChange={(e) => setCycle(e.target.value as Cycle)}>
            {CYCLES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="field-row">
        <Field id="sub-due" label="Next due date" error={errors.nextDue}>
          <input
            id="sub-due"
            type="date"
            value={nextDue}
            onChange={(e) => setNextDue(e.target.value)}
            aria-invalid={!!errors.nextDue}
            aria-describedby={errors.nextDue ? 'sub-due-error' : undefined}
          />
        </Field>
        <Field id="sub-category" label="Expense category">
          <select id="sub-category" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <label className="check">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Active (untick to pause without deleting)
      </label>
      <Field id="sub-notes" label="Notes" optional>
        <textarea id="sub-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormActions saving={saving} onCancel={onCancel} />
    </form>
  );
}
