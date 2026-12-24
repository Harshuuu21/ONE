import { DAY_MS } from '../../shared/utils/dates.js';
import { PaymentMethod } from '../../shared/types/payment-methods.js';
import { PolicyConfig } from '../policies/policy.registry.js';
import { CapturedPayment } from './capture.schema.js';

/**
 * Pure rules for turning alerts into transactions. One payment often raises several alerts:
 * the bank's SMS, the payment app's notification and later a statement line. These rules
 * decide whether an alert is news or another look at something already recorded.
 */
export interface Candidate {
  id: string;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  category: string;
  status: string;
  date: Date;
  merchant: string | null;
  accountHint: string | null;
  evidence: { sender: string; ref: string | null }[];
}

export type Verdict =
  | { action: 'CREATE' }
  | { action: 'IGNORE' }
  /** The same payment again: fill in whatever was missing. */
  | { action: 'MERGE'; id: string }
  /** The payment turned out to be money moved between the member's own pots. */
  | { action: 'MARK_TRANSFER'; id: string; category: string }
  | { action: 'SET_STATUS'; id: string; status: 'FAILED' | 'REVERSED' | 'REFUNDED' };

const TRANSFER_PURPOSES = new Set(['CASH_WITHDRAWAL', 'CASH_DEPOSIT', 'CARD_BILL', 'WALLET_TOPUP']);

/** Refunds count as money in only when the original payment is unknown. */
export function transactionKind(p: CapturedPayment): { type: Candidate['type']; category: string | null } {
  if (TRANSFER_PURPOSES.has(p.purpose)) return { type: 'TRANSFER', category: p.purpose };
  if (p.purpose === 'REFUND' || p.status === 'REVERSED') return { type: 'INCOME', category: 'REFUND' };
  return p.direction === 'CREDIT' ? { type: 'INCOME', category: 'INCOME' } : { type: 'EXPENSE', category: null };
}

const words = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

/** True when two names share a meaningful word, such as "SWIGGY LTD" and "Swiggy". */
export function sameMerchant(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const known = new Set(words(a));
  return words(b).some((w) => known.has(w));
}

const isMoneyOut = (c: Candidate) => c.type === 'EXPENSE' || (c.type === 'TRANSFER' && c.category !== 'CASH_DEPOSIT');

const nearest = (list: Candidate[], at: number) =>
  [...list].sort((a, b) => Math.abs(a.date.getTime() - at) - Math.abs(b.date.getTime() - at))[0];

export function decide(p: CapturedPayment, candidates: Candidate[], policy: PolicyConfig<'capture'>): Verdict {
  // The member recorded cash on purpose; two equal amounts are two payments
  if (p.method === 'CASH' && p.purpose === 'PAYMENT') return { action: 'CREATE' };

  const at = Date.parse(p.occurredAt);
  const within = (c: Candidate, ms: number) => Math.abs(c.date.getTime() - at) <= ms;
  const recent = candidates.filter((c) => within(c, policy.referenceDays * DAY_MS));
  const sameRef = p.ref ? recent.filter((c) => c.evidence.some((e) => e.ref === p.ref)) : [];
  const moment =
    p.channel === 'BANK' ? policy.bankWindowHours * 3_600_000 : policy.sameMomentMinutes * 60_000;

  if (p.status === 'FAILED') {
    const hit = sameRef[0] ?? nearest(recent.filter((c) => within(c, moment) && isMoneyOut(c)), at);
    return hit ? { action: 'SET_STATUS', id: hit.id, status: 'FAILED' } : { action: 'IGNORE' };
  }

  if (p.status === 'REVERSED') {
    const open = recent.filter((c) => c.status === 'COMPLETED' || c.status === 'PENDING');
    const byRef = sameRef.find((c) => open.includes(c));
    // A bounced cheque we were given comes back as a debit; every other reversal is a credit
    const others = open.filter((c) => c.date.getTime() <= at && isMoneyOut(c) === (p.direction === 'CREDIT'));
    const hit = byRef ?? (p.ref || others.length !== 1 ? undefined : others[0]);
    if (hit) return { action: 'SET_STATUS', id: hit.id, status: 'REVERSED' };
    if (sameRef.length > 0) return { action: 'MERGE', id: sameRef[0].id };
    return p.direction === 'CREDIT' ? { action: 'CREATE' } : { action: 'IGNORE' };
  }

  if (p.purpose === 'REFUND') {
    const paid = recent.filter((c) => c.type === 'EXPENSE' && c.status === 'COMPLETED' && c.date.getTime() <= at);
    const hit =
      sameRef.find((c) => paid.includes(c)) ??
      nearest(paid.filter((c) => sameMerchant(c.merchant, p.merchant)), at) ??
      (p.merchant || paid.length !== 1 ? undefined : paid[0]);
    if (hit) return { action: 'SET_STATUS', id: hit.id, status: 'REFUNDED' };
  }

  const moneyOut = p.direction === 'DEBIT';
  const sameWay = (c: Candidate) => isMoneyOut(c) === moneyOut;

  if (sameRef.length > 0) {
    const again = sameRef.find(sameWay);
    if (again) return { action: 'MERGE', id: again.id };
    const otherSide = sameRef[0];
    const differentAccounts = !p.accountHint || !otherSide.accountHint || p.accountHint !== otherSide.accountHint;
    // One reference seen leaving one account and reaching another belongs to the same person
    if (differentAccounts) return { action: 'MARK_TRANSFER', id: otherSide.id, category: 'SELF_TRANSFER' };
  }

  // The card or wallet confirms what the bank already reported as a plain debit
  if (p.purpose === 'CARD_BILL' || p.purpose === 'WALLET_TOPUP') {
    const reach = p.purpose === 'CARD_BILL' ? policy.cardBillDays * DAY_MS : moment;
    const hit = nearest(
      recent.filter(
        (c) => within(c, reach) && isMoneyOut(c) && c.status !== 'FAILED' && !c.evidence.some((e) => e.sender === p.sender)
      ),
      at
    );
    if (hit) return { action: 'MARK_TRANSFER', id: hit.id, category: p.purpose };
  }

  const twins = recent.filter(
    (c) =>
      within(c, moment) &&
      sameWay(c) &&
      // A sender describes each payment once, so a second alert is a second payment
      !c.evidence.some((e) => e.sender === p.sender) &&
      !(p.ref && c.evidence.some((e) => e.ref && e.ref !== p.ref)) &&
      !(p.accountHint && c.accountHint && p.accountHint !== c.accountHint)
  );
  const hit = nearest(twins.filter((c) => sameMerchant(c.merchant, p.merchant)), at) ?? nearest(twins, at);
  return hit ? { action: 'MERGE', id: hit.id } : { action: 'CREATE' };
}

const VAGUE = new Set<string>(['BANK_TRANSFER', 'NET_BANKING']);

/** Keeps the more specific of two payment methods. */
export const betterMethod = (known: string | null, seen: PaymentMethod): string =>
  !known || (VAGUE.has(known) && !VAGUE.has(seen)) ? seen : known;

const METHOD_LABEL: Record<PaymentMethod, string> = {
  UPI: 'UPI payment',
  UPI_LITE: 'UPI Lite payment',
  CARD: 'Debit card payment',
  CREDIT_CARD: 'Credit card payment',
  NET_BANKING: 'Net banking payment',
  NEFT: 'NEFT transfer',
  RTGS: 'RTGS transfer',
  IMPS: 'IMPS transfer',
  BANK_TRANSFER: 'Bank transfer',
  CHEQUE: 'Cheque',
  AUTOPAY: 'Automatic payment',
  ATM: 'Cash withdrawal',
  WALLET: 'Wallet payment',
  FASTAG: 'FASTag toll',
  PAY_LATER: 'Pay-later payment',
  PREPAID_CARD: 'Prepaid card payment',
  E_RUPEE: 'e-Rupee payment',
  BANK_CHARGE: 'Bank charge',
  CASH: 'Cash payment',
};

const PURPOSE_LABEL: Partial<Record<CapturedPayment['purpose'], string>> = {
  CASH_WITHDRAWAL: 'Cash withdrawal',
  CASH_DEPOSIT: 'Cash deposit',
  CARD_BILL: 'Credit card bill',
  WALLET_TOPUP: 'Wallet top-up',
  REFUND: 'Refund',
};

export function titleFor(p: CapturedPayment): string {
  const purpose = PURPOSE_LABEL[p.purpose];
  if (purpose) return p.merchant && p.purpose === 'REFUND' ? `Refund from ${p.merchant}` : purpose;
  if (p.merchant) return p.merchant;
  return p.direction === 'CREDIT' ? 'Money received' : METHOD_LABEL[p.method];
}
