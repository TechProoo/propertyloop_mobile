const trim = (n: number) => String(Math.round(n * 100) / 100);

/** "₦185 million", so a missing zero is easy to spot. */
export function nairaWords(n: number) {
  if (n >= 1e9) return `₦${trim(n / 1e9)} billion`;
  if (n >= 1e6) return `₦${trim(n / 1e6)} million`;
  if (n >= 1e3) return `₦${trim(n / 1e3)} thousand`;
  return "";
}

export const withCommas = (raw: string) => raw.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
