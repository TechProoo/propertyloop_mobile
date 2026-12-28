// Dates and prices for a shortlet stay, shared by the shortlet page and the
// booking page so both always say the same thing.

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const DAYS_AHEAD = 90;
export const MAX_NIGHTS = 30;
export const MAX_GUESTS = 10;
/** Matches the server, which works out the final price. */
const SERVICE_FEE = 0.1;

/** `checkIn` is a plain calendar day, "2026-12-29". */
export type Stay = { checkIn: string; nights: number; guests: number };

/**
 * The calendar day on this phone. toISOString() would turn midnight in Lagos
 * into the evening before, and book the wrong night.
 */
export function dayKey(d: Date) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function fromKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Tomorrow onwards. */
export function stayDays() {
  const now = new Date();
  return Array.from(
    { length: DAYS_AHEAD },
    (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1),
  );
}

export function checkOutOf({ checkIn, nights }: Stay) {
  const d = fromKey(checkIn);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + nights);
}

export const weekday = (d: Date) => WEEKDAYS[d.getDay()];
export const dayLabel = (d: Date) => `${weekday(d)} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const nightsLabel = (n: number) => `${n} night${n === 1 ? "" : "s"}`;

export function stayPrice(nightly: number, nights: number) {
  const subtotal = nightly * nights;
  const serviceFee = Math.round(subtotal * SERVICE_FEE);
  return { subtotal, serviceFee, total: subtotal + serviceFee };
}

const between = (raw: string | undefined, max: number) => {
  const n = Math.floor(Number(raw));
  return n >= 1 && n <= max ? n : 2;
};

/** The stay carried over from another page, or tomorrow for two nights. */
export function startingStay(from: { checkIn?: string; nights?: string; guests?: string } = {}): Stay {
  const days = stayDays().map(dayKey);
  return {
    checkIn: from.checkIn && days.includes(from.checkIn) ? from.checkIn : days[0],
    nights: between(from.nights, MAX_NIGHTS),
    guests: between(from.guests, MAX_GUESTS),
  };
}

/** Nights already promised to a guest. Leaving on the 5th frees the 5th. */
export type TakenStay = { checkIn: string; checkOut: string };

const nightTaken = (key: string, taken: TakenStay[]) =>
  taken.some((t) => t.checkIn.slice(0, 10) <= key && key < t.checkOut.slice(0, 10));

/** How many nights in a row are free from this day, up to the longest stay. */
export function freeNights(checkIn: string, taken: TakenStay[]) {
  let n = 0;
  while (n < MAX_NIGHTS && !nightTaken(dayKey(checkOutOf({ checkIn, nights: n, guests: 1 })), taken)) n++;
  return n;
}

export const stayIsFree = (stay: Stay, taken: TakenStay[]) =>
  freeNights(stay.checkIn, taken) >= stay.nights;

/** The nearest stay that is free: the same day if it can be, else the next one. */
export function nearestFree(stay: Stay, taken: TakenStay[]): Stay {
  if (stayIsFree(stay, taken)) return stay;
  const days = stayDays().map(dayKey);
  const later = [...days.filter((d) => d >= stay.checkIn), ...days];
  const checkIn =
    later.find((d) => freeNights(d, taken) >= stay.nights) ??
    later.find((d) => freeNights(d, taken) > 0);
  if (!checkIn) return stay;
  return { ...stay, checkIn, nights: Math.min(stay.nights, freeNights(checkIn, taken)) };
}

/** "Tue 29 Dec → Fri 1 Jan", from the server's dates. */
export const stayRange = (s: TakenStay) =>
  `${dayLabel(fromKey(s.checkIn.slice(0, 10)))} → ${dayLabel(fromKey(s.checkOut.slice(0, 10)))}`;

export const isOver = (s: TakenStay) => s.checkOut.slice(0, 10) <= dayKey(new Date());
