/** What went wrong, in words a person can act on. */
export function errText(e: any): string {
  const m = e?.response?.data?.message;
  if (m) return Array.isArray(m) ? m.join(", ") : String(m);
  if (e?.response) return "Something went wrong on our side. Please try again.";
  return "Check your internet and try again.";
}
