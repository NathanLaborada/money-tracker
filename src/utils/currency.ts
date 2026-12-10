export const MAX_CENTAVOS = 10_000_000_000; // ₱100,000,000.00

export const AMOUNT_ERROR = 'Enter an amount greater than ₱0.00, with at most 2 decimal places.';

const pesoFormat = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 123456 centavos -> "₱1,234.56" */
export function formatPeso(centavos: number): string {
  return pesoFormat.format(centavos / 100);
}

/** "1,234.5" -> 123450 centavos. Returns null for anything that isn't a positive amount. */
export function parseAmount(input: string): number | null {
  const m = /^(\d*)(?:\.(\d{0,2}))?$/.exec(input.trim().replace(/,/g, ''));
  if (!m) return null;
  const centavos = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return centavos > 0 && centavos <= MAX_CENTAVOS ? centavos : null;
}

/** 123450 -> "1234.50" for pre-filling an edit form. */
export function centavosToInput(centavos: number): string {
  return (centavos / 100).toFixed(2);
}

/** plural(1, 'expense') → "1 expense", plural(3, 'expense') → "3 expenses" */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}
