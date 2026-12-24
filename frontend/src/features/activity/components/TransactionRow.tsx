'use client';

import {
  ArrowDownLeft,
  ArrowLeftRight,
  Banknote,
  Car,
  CreditCard,
  Fuel,
  Heart,
  House,
  Plane,
  Popcorn,
  Receipt,
  ShoppingBag,
  ShoppingBasket,
  Utensils,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { currency } from '@/lib/utils/currency';
import { categoryLabel, isNotCounted, methodLabel, needsRupeeAmount, statusNote } from '../labels';
import type { Transaction } from '../types';

const ICONS: Record<string, LucideIcon> = {
  FOOD: Utensils,
  GROCERIES: ShoppingBasket,
  SHOPPING: ShoppingBag,
  PETROL: Fuel,
  TRANSPORT: Car,
  TRAVEL: Plane,
  RENT: House,
  BILLS_UTILITIES: Zap,
  SUBSCRIPTION: CreditCard,
  MEDICINE: Heart,
  ENTERTAINMENT: Popcorn,
  OUTING: Popcorn,
};

const iconFor = (t: Transaction): LucideIcon => {
  if (t.type === 'INCOME') return ArrowDownLeft;
  if (t.type === 'TRANSFER') return ArrowLeftRight;
  if (t.paymentMethod === 'CASH') return Banknote;
  return ICONS[t.category] ?? Receipt;
};

export function amountLabel(t: Transaction): string {
  if (needsRupeeAmount(t)) return `${t.originalCurrency} ${t.originalAmount}`;
  return `${t.type === 'INCOME' ? '+' : ''}${currency(t.amount)}`;
}

/** One line in a list of payments. */
export function TransactionRow({ transaction: t, onOpen }: { transaction: Transaction; onOpen?: (t: Transaction) => void }) {
  const Icon = iconFor(t);
  const note = statusNote(t);
  const details = [categoryLabel(t.category), methodLabel(t.paymentMethod), t.accountHint && `··${t.accountHint}`, t.isDemo && 'Demo']
    .filter(Boolean)
    .join(' · ');

  const content = (
    <>
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${
          t.type === 'INCOME' ? 'bg-primary/10 text-primary' : 'bg-secondary text-secondary-foreground'
        }`}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{t.merchant || t.title}</span>
        <span className="block truncate text-xs text-muted-foreground">{details}</span>
      </span>
      <span className="shrink-0 text-right">
        <span
          className={`block text-[15px] font-semibold tabular-nums ${
            isNotCounted(t) ? 'text-muted-foreground line-through' : t.type === 'INCOME' ? 'text-primary' : ''
          }`}
        >
          {amountLabel(t)}
        </span>
        {note && (
          <span className={`block text-xs ${note.tone === 'warning' ? 'font-medium text-warning' : 'text-muted-foreground'}`}>
            {note.text}
          </span>
        )}
      </span>
    </>
  );

  const className = 'flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left';
  return onOpen ? (
    <button type="button" onClick={() => onOpen(t)} className={`${className} transition-colors hover:bg-secondary/40`}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}
