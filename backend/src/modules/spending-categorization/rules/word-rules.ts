import { SpendingCategory } from '../types/index.js';

/**
 * Plain words that say what a payment was for, used only when the shop itself is not known.
 * Whole words only, so "Current Affairs" is not rent. First match wins.
 */
const WORD_RULES: [RegExp, SpendingCategory][] = [
  [/\b(insurance|lic)\b/, 'INSURANCE'],
  [/\b(rent|landlord|housing society|society maintenance)\b/, 'RENT'],
  [/\b(school|college|university|tuitions?|coaching|academy|vidyalaya|(exam|course|school|college) fees?)\b/, 'EDUCATION'],
  [/\b(hospital|clinic|pharmacy|pharma|medicals?|medicines?|chemists?|diagnostics?|dental|doctor)\b/, 'MEDICINE'],
  [/\b(petrol|diesel|cng|fuels?|petroleum)\b/, 'PETROL'],
  [/\b(kirana|grocer(y|ies)|supermarket|provisions?|vegetables?|sabzi|fruits?|milk|dairy|ration)\b/, 'GROCERIES'],
  [/\b(restaurant|cafe|tea|chai|coffee|bakery|sweets|dhaba|foods?|canteen|juice|snacks?|breakfast|lunch|dinner|biryani|pizza)\b/, 'FOOD'],
  [/\b(auto|rickshaw|taxi|cabs?|metro|bus|toll|fastag|parking)\b/, 'TRANSPORT'],
  [/\b(electricity|water bill|gas bill|broadband|recharge|wifi|dth|(phone|mobile) bill)\b/, 'BILLS_UTILITIES'],
  [/\b(travels|airlines?|flights?|railways?|hotel|resort)\b/, 'TRAVEL'],
  [/\b(cinemas?|movies?|theatre)\b/, 'OUTING'],
  [/\b(garments?|textiles?|footwear|jewellers|clothes|sarees?|electronics|stationery)\b/, 'SHOPPING'],
];

export const categoryFromWords = (normalizedName: string | undefined): SpendingCategory | null =>
  (normalizedName && WORD_RULES.find(([words]) => words.test(normalizedName))?.[1]) || null;
