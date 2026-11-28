import { useRef, useState, type FormEvent } from 'react';
import type { Category, Expense } from '../types';
import { AMOUNT_ERROR, centavosToInput, parseAmount } from '../utils/currency';
import { isValidISODate } from '../utils/dateUtils';
import { newId } from '../utils/storage';
import { DATE_ERROR, Field, FormActions, type FormErrors } from './Field';

interface Props {
  initial?: Expense;
  today: string;
  categories: Category[];
  onSave: (expense: Expense) => void;
  /** When given, shows "Save & add another" (new expenses only). */
  onSaveAnother?: (expense: Expense) => void;
  onCancel: () => void;
}

export default function ExpenseForm({ initial, today, categories, onSave, onSaveAnother, onCancel }: Props) {
  const [amount, setAmount] = useState(initial ? centavosToInput(initial.amount) : '');
  const [category, setCategory] = useState<Category>(initial?.category ?? '');
  const [date, setDate] = useState(initial?.date ?? today);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const submitted = useRef(false);

  function submit(e: FormEvent<HTMLFormElement>) {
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
    const again = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('name') === 'again';
    (again && onSaveAnother ? onSaveAnother : onSave)({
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
      {/* Tappable chips (radio buttons) instead of a dropdown: one tap instead of two. */}
      <fieldset
        className={`field chips-field${errors.category ? ' has-error' : ''}`}
        aria-describedby={errors.category ? 'expense-category-error' : undefined}
      >
        <legend>Category</legend>
        <div className="chips">
          {categories.map((c) => (
            <label key={c} className="chip">
              <input type="radio" name="expense-category" value={c} checked={category === c} onChange={() => setCategory(c)} />
              <span>{c}</span>
            </label>
          ))}
        </div>
        {errors.category && (
          <p className="field-error" id="expense-category-error">
            {errors.category}
          </p>
        )}
      </fieldset>
      <Field id="expense-description" label="Description" optional>
        <input
          id="expense-description"
          maxLength={120}
          placeholder="e.g. Jeepney fare, lunch"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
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
      <Field id="expense-notes" label="Notes" optional>
        <textarea id="expense-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormActions saving={saving} onCancel={onCancel} />
      {/* After Save on purpose: the keyboard's Enter/Go key presses the form's first submit button. */}
      {onSaveAnother && !initial && (
        <button type="submit" name="again" className="btn btn-ghost" disabled={saving}>
          Save &amp; add another
        </button>
      )}
    </form>
  );
}
