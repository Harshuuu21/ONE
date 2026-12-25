import { SpendingCategory } from '../spending-categorization/types/index.js';
import { toSpendingCategory } from '../spending-categorization/utils/category.utils.js';
import { DAY_MS, istParts, startOfDay, startOfMonth, startOfWeek } from '../../shared/utils/dates.js';

/** Pure text understanding: which question is this, and what amount, dates or shop does it mention? */
export type Intent =
  | 'LEND'
  | 'TRIP'
  | 'GOAL'
  | 'SAFE_TO_SPEND'
  | 'EMERGENCY_FUND'
  | 'DEBT'
  | 'UPCOMING'
  | 'SUBSCRIPTIONS'
  | 'CASH'
  | 'REPUTATION'
  | 'SUGGESTIONS'
  | 'SPENDING'
  | 'BALANCE'
  | 'OVERVIEW'
  | 'INCOME'
  | 'LARGEST'
  | 'ADVICE'
  | 'HELP';

/** Checked in order, so specific questions win over general words such as "spend". */
const PATTERNS: [Intent, RegExp][] = [
  ['LEND', /\b(lend|lending|back (a|this|someone)|community pool)\b/],
  [
    'ADVICE',
    /\binvest in\b|\b(buy|sell)\b.*\b(shares?|stocks?|funds?|crypto|bitcoin|ipo|gold)\b|\b(best|which)\b.*\b(bank|loan|insurance|card|funds?|stocks?|shares?)\b.*\b(best|for|buy|take|get|should)\b/,
  ],
  ['LARGEST', /\b(biggest|largest|highest|most expensive)\b/],
  ['SUBSCRIPTIONS', /\b(subscriptions?|recurring|auto ?pay|memberships?)\b/],
  ['CASH', /\b(cash|atm)\b/],
  ['TRIP', /\b(trips?|travel|holiday|vacation|fly|flight)\b/],
  ['EMERGENCY_FUND', /\b(emergency|rainy day|safety net|buffer)\b/],
  ['GOAL', /\b(goals?|target|saving for|save for)\b/],
  ['SAFE_TO_SPEND', /\b(safe(ly)?( to)? spend|can i (afford|spend|buy)|afford|how much can i|kharch.* sakt[ai])\b/],
  ['DEBT', /\b(debts?|loans?|emis?|owe|borrow(ed)?|repay(ment)?s?)\b/],
  ['UPCOMING', /\b(upcoming|due|bills?|calendar|next payment)\b/],
  ['REPUTATION', /\b(reputation|trust score|my score)\b/],
  ['SUGGESTIONS', /\b(suggest|recommend|advice|advise|what should i|save more|improve|tips?)\b/],
  ['INCOME', /\b(salary|income|earn(ed|ings?)?)\b/],
  ['SPENDING', /\b(kharch[ae]?|spen(d|t|ding)|expenses?|categor(y|ies)|where.*money|cost)\b/],
  ['BALANCE', /\b(balances?|accounts?|how much (money )?do i have|bank|paisa|paise)\b/],
  ['OVERVIEW', /\b(summar(y|ise|ize)|overview|trajectory|health|how am i doing|month|savings?)\b/],
];

export function detectIntent(text: string): Intent {
  const normalized = text.toLowerCase();
  return PATTERNS.find(([, pattern]) => pattern.test(normalized))?.[0] ?? 'HELP';
}

export interface Period {
  from: Date;
  to: Date;
  label: string;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** Reads "today", "last week", "this month" or a month name. A month name means the latest one that has started. */
export function extractPeriod(text: string, now: Date): Period | null {
  const t = text.toLowerCase();
  const today = startOfDay(now);
  const week = startOfWeek(now);
  const month = startOfMonth(now);
  if (/\btoday\b/.test(t)) return { from: today, to: now, label: 'today' };
  if (/\byesterday\b/.test(t)) return { from: new Date(today.getTime() - DAY_MS), to: today, label: 'yesterday' };
  if (/\blast week\b/.test(t)) return { from: new Date(week.getTime() - 7 * DAY_MS), to: week, label: 'last week' };
  if (/\bthis week\b/.test(t)) return { from: week, to: now, label: 'this week' };
  if (/\blast month\b/.test(t)) return { from: startOfMonth(now, -1), to: month, label: 'last month' };
  if (/\bthis month\b/.test(t)) return { from: month, to: now, label: 'this month' };
  // "may" is also an everyday word, so it only counts after "in" or "during"
  const index = MONTHS.findIndex((name) =>
    name === 'may' ? /\b(in|during|for|of) may\b/.test(t) : new RegExp(`\\b(${name}|${name.slice(0, 3)})\\b`).test(t)
  );
  if (index < 0) return null;
  const back = (istParts(now).month - index + 12) % 12;
  const from = startOfMonth(now, -back);
  const name = MONTHS[index];
  return {
    from,
    to: back === 0 ? now : startOfMonth(now, -back + 1),
    label: `in ${name[0].toUpperCase()}${name.slice(1)} ${istParts(from).year}`,
  };
}

/** The shop named in the question, chosen from the shops this member has actually paid. */
export function findMerchant(text: string, merchants: string[]): string | null {
  const asked = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  const hits = merchants.filter((name) => {
    const clean = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const first = clean.split(' ')[0];
    return asked.includes(` ${clean} `) || (first.length >= 4 && asked.includes(` ${first} `));
  });
  return hits.sort((a, b) => b.length - a.length)[0] ?? null;
}

export function findCategory(text: string): SpendingCategory | null {
  return toSpendingCategory(text.toLowerCase().replace(/\bbills? (due|payment)\b/g, ''));
}

const MULTIPLIER: Record<string, number> = { k: 1e3, thousand: 1e3, lakh: 1e5, lakhs: 1e5, l: 1e5, crore: 1e7, cr: 1e7 };

/** Reads amounts such as "₹2,500", "5k", "1.5 lakh" or "Rs 300". Bare numbers under 50 are ignored. */
export function extractAmount(text: string): number | null {
  const pattern = /(₹|\brs\.?|\binr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?|l|crore|cr)?\b/gi;
  for (const [, symbol, digits, unit] of text.matchAll(pattern)) {
    const value = Number(digits.replace(/,/g, '')) * (unit ? MULTIPLIER[unit.toLowerCase()] : 1);
    if (value > 0 && (symbol || unit || value >= 50)) return value;
  }
  return null;
}
