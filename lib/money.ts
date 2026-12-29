/** Full naira, grouped — for prices and totals that must not be rounded. */
export function naira(n: number): string {
  return "₦" + Math.round(n).toLocaleString("en-NG");
}

/** Compact naira for tight spaces — "₦2.5M", "₦800k". */
export function nairaShort(n: number): string {
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `₦${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (n >= 1_000) return `₦${Math.round(n / 1_000)}k`;
  return `₦${n}`;
}
