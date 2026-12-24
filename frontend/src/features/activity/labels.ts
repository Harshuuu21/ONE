import type { Transaction } from './types';

const METHODS: Record<string, string> = {
  UPI: 'UPI',
  UPI_LITE: 'UPI Lite',
  CARD: 'Debit card',
  CREDIT_CARD: 'Credit card',
  NET_BANKING: 'Net banking',
  NEFT: 'NEFT',
  RTGS: 'RTGS',
  IMPS: 'IMPS',
  BANK_TRANSFER: 'Bank transfer',
  CHEQUE: 'Cheque',
  AUTOPAY: 'AutoPay',
  ATM: 'ATM',
  WALLET: 'Wallet',
  FASTAG: 'FASTag',
  PAY_LATER: 'Pay later',
  PREPAID_CARD: 'Prepaid card',
  E_RUPEE: 'e-Rupee',
  BANK_CHARGE: 'Bank charge',
  CASH: 'Cash',
};

const CATEGORIES: Record<string, string> = {
  BILLS_UTILITIES: 'Bills',
  PETROL: 'Fuel',
  MISCELLANEOUS: 'Other',
  OUTING: 'Going out',
  CASH_WITHDRAWAL: 'Cash taken out',
  CASH_DEPOSIT: 'Cash paid in',
  CARD_BILL: 'Card bill',
  WALLET_TOPUP: 'Wallet top-up',
  SELF_TRANSFER: 'Between your accounts',
  CASH_COUNTED_UP: 'Cash count',
  CASH_COUNTED_DOWN: 'Cash count',
};

const words = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase().replace(/_/g, ' ');

export const methodLabel = (method: string | null) => (method ? (METHODS[method] ?? words(method)) : null);
export const categoryLabel = (category: string) => CATEGORIES[category] ?? words(category);

/** What to say about a payment that is not simply done. Null when there is nothing to add. */
export function statusNote(t: Transaction): { text: string; tone: 'warning' | 'muted' } | null {
  if (needsRupeeAmount(t)) return { text: 'Add the rupee amount', tone: 'warning' };
  switch (t.status) {
    case 'PENDING':
      return { text: 'Pending', tone: 'warning' };
    case 'FAILED':
      return { text: 'Failed, not counted', tone: 'muted' };
    case 'REVERSED':
      return { text: 'Reversed, not counted', tone: 'muted' };
    case 'REFUNDED':
      return { text: 'Refunded, not counted', tone: 'muted' };
    default:
      return null;
  }
}

export const isNotCounted = (t: Transaction) => ['FAILED', 'REVERSED', 'REFUNDED'].includes(t.status);

/** The bank named the price in another currency and has not said the rupee figure yet. */
export const needsRupeeAmount = (t: Transaction) =>
  t.amount === 0 && t.originalAmount !== null && t.originalCurrency !== null && !isNotCounted(t);
