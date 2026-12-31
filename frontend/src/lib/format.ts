export function formatAed(value: number | string): string {
  const amount = typeof value === 'number' ? value : Number(value);
  const safeAmount = Number.isFinite(amount) ? amount : 0;

  return `AED ${safeAmount.toFixed(2)}`;
}
