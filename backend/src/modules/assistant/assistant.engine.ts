/** Pure text understanding: which question is this, and which amount does it mention? */
export type Intent =
  | 'LEND'
  | 'TRIP'
  | 'GOAL'
  | 'SAFE_TO_SPEND'
  | 'EMERGENCY_FUND'
  | 'DEBT'
  | 'UPCOMING'
  | 'REPUTATION'
  | 'SUGGESTIONS'
  | 'SPENDING'
  | 'BALANCE'
  | 'OVERVIEW'
  | 'HELP';

/** Checked in order, so specific questions win over general words such as "spend". */
const PATTERNS: [Intent, RegExp][] = [
  ['LEND', /\b(lend|lending|back (a|this|someone)|community pool)\b/],
  ['TRIP', /\b(trips?|travel|holiday|vacation|fly|flight)\b/],
  ['EMERGENCY_FUND', /\b(emergency|rainy day|safety net|buffer)\b/],
  ['GOAL', /\b(goals?|target|saving for|save for)\b/],
  ['SAFE_TO_SPEND', /\b(safe(ly)?( to)? spend|can i (afford|spend|buy)|afford|how much can i)\b/],
  ['DEBT', /\b(debts?|loans?|emis?|owe|borrow(ed)?|repay(ment)?s?)\b/],
  ['UPCOMING', /\b(upcoming|due|bills?|calendar|subscriptions?|next payment)\b/],
  ['REPUTATION', /\b(reputation|trust score|my score)\b/],
  ['SUGGESTIONS', /\b(suggest|recommend|advice|advise|what should i|save more|improve|tips?)\b/],
  ['SPENDING', /\b(spen(d|t|ding)|expenses?|categor(y|ies)|where.*money|cost)\b/],
  ['BALANCE', /\b(balances?|accounts?|how much (money )?do i have|bank)\b/],
  ['OVERVIEW', /\b(summar(y|ise|ize)|overview|trajectory|health|how am i doing|month|income|savings?)\b/],
];

export function detectIntent(text: string): Intent {
  const normalized = text.toLowerCase();
  return PATTERNS.find(([, pattern]) => pattern.test(normalized))?.[0] ?? 'HELP';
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
