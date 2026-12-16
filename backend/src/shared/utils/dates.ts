/** Calendar helpers. Financial periods follow India Standard Time (UTC+05:30, no daylight saving). */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

const toIst = (date: Date) => new Date(date.getTime() + IST_OFFSET_MS);
const fromIst = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month, day) - IST_OFFSET_MS);

export function istParts(date: Date) {
  const d = toIst(date);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate(), weekday: d.getUTCDay() };
}

export const dayKey = (date: Date): string => toIst(date).toISOString().slice(0, 10);
export const monthKey = (date: Date): string => dayKey(date).slice(0, 7);

/** ISO 8601 week, e.g. "2026-W51". */
export function weekKey(date: Date): string {
  const { year, month, day } = istParts(date);
  const thursday = new Date(Date.UTC(year, month, day));
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((thursday.getTime() - yearStart) / DAY_MS + 1) / 7);
  return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function startOfDay(date: Date): Date {
  const { year, month, day } = istParts(date);
  return fromIst(year, month, day);
}

/** Monday 00:00 IST of the week containing `date`. */
export function startOfWeek(date: Date): Date {
  const { year, month, day, weekday } = istParts(date);
  return fromIst(year, month, day - ((weekday + 6) % 7));
}

/** First day of the month containing `date`, moved by `offset` months. */
export function startOfMonth(date: Date, offset = 0): Date {
  const { year, month } = istParts(date);
  return fromIst(year, month + offset, 1);
}

/** Adds months, clamping to the last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(date: Date, months: number): Date {
  const d = toIst(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return new Date(d.getTime() - IST_OFFSET_MS);
}

export const daysBetween = (from: Date, to: Date): number =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);

export const formatDay = (date: Date): string =>
  date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

export const formatMonth = (date: Date): string =>
  date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
