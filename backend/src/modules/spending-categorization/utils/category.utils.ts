import { SPENDING_CATEGORIES } from '../rules/category-rules.js';
import { SpendingCategory } from '../types/index.js';

/** Everyday words that map to one of the fixed spending categories. First match wins. */
const KEYWORDS: [RegExp, SpendingCategory][] = [
  [/rent|workspace|housing|maintenance/, 'RENT'],
  [/grocer|supermarket|kirana/, 'GROCERIES'],
  [/food|dining|restaurant|cafe|coffee/, 'FOOD'],
  [/subscription|software|saas|streaming/, 'SUBSCRIPTION'],
  [/fuel|petrol|diesel/, 'PETROL'],
  [/medic|health|pharma|hospital/, 'MEDICINE'],
  [/transport|commute|cab|logistic/, 'TRANSPORT'],
  [/travel|flight|hotel|trip/, 'TRAVEL'],
  [/utilit|bill|electric|internet|recharge/, 'BILLS_UTILITIES'],
  [/educat|tuition|course|book/, 'EDUCATION'],
  [/insur/, 'INSURANCE'],
  [/invest|mutual|sip|stock/, 'INVESTMENT'],
  [/entertain|gaming|movie/, 'ENTERTAINMENT'],
  [/outing|leisure/, 'OUTING'],
  [/shop|cloth|inventory|supplies|hardware|gear|electronic/, 'SHOPPING'],
];

export const isSpendingCategory = (value: string): value is SpendingCategory =>
  Object.prototype.hasOwnProperty.call(SPENDING_CATEGORIES, value);

/** Maps a label such as "Food & Dining" to its category, or null when nothing fits. */
export function toSpendingCategory(label: string | null | undefined): SpendingCategory | null {
  if (!label) return null;
  const code = label.trim().toUpperCase();
  if (isSpendingCategory(code)) return code;
  const text = label.toLowerCase();
  return KEYWORDS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}
