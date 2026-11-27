import { useRef, useState, type FormEvent } from 'react';
import { CATEGORIES, type Category, type Expense } from '../types';
import { AMOUNT_ERROR, centavosToInput, parseAmount } from '../utils/currency';
import { isValidISODate } from '../utils/dateUtils';
import { newId } from '../utils/storage';
import { DATE_ERROR, Field, FormActions, type FormErrors } from './Field';

interface Props {
  initial?: Expense;
  today: string;
  onSave: (expense: Expense) => void;
  onCancel: () => void;
}

export default function ExpenseForm({ initial, today, onSave, onCancel }: Props) {
  const [amount, setAmount] = useState(initial ? centavosToInput(initial.amount) : '');
  const [category, setCategory] = useState<Category | ''>(initial?.category ?? '');
  const [date, setDate] = useState(initial?.date ?? today);
  const [description, setDescription] = useState(initial?.description ?? '');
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
    if (!category) next.category = 'Choose a category.';
    if (!isValidISODate(date)) next.date = DATE_ERROR;
    setErrors(next);
    if (cents === null || !category || next.date) return;

    submitted.current = true;
    setSaving(true);
    onSave({
      id: initial?.id ?? newId(),
      amount: cents,
      category,
      date,
      description: description.trim(),
      notes: notes.trim(),
      createdAt: initial?.createdAt ?? Date.now(),
    });
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field-row">
        <Field id="expense-amount" label="Amount (₱)" error={errors.amount}>
          <input
            id="expense-amount"
            inputMode="decimal"
            placeholder="0.00"
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={!!errors.amount}
            aria-describedby={errors.amount ? 'expense-amount-error' : undefined}
          />
        </Field>
        <Field id="expense-category" label="Category" error={errors.category}>
          <select
            id="expense-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
            aria-invalid={!!errors.category}
            aria-describedby={errors.category ? 'expense-category-error' : undefined}
          >
            <option value="" disabled>
              Select…
            </option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id="expense-date" label="Date" error={errors.date}>
        <input
          id="expense-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-invalid={!!errors.date}
          aria-describedby={errors.date ? 'expense-date-error' : undefined}
        />
      </Field>
      <Field id="expense-description" label="Description" optional>
        <input
          id="expense-description"
          maxLength={120}
          placeholder="e.g. Jeepney fare, lunch"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field id="expense-notes" label="Notes" optional>
        <textarea id="expense-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormActions saving={saving} onCancel={onCancel} />
    </form>
  );
}
