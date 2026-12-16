import { api } from '@/services/api';
import type { Transaction } from '../types';

interface ApiTransaction {
  id: string;
  title: string;
  merchant: string | null;
  amount: number;
  date: string;
  category: string;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  paymentMethod: string | null;
  upiId: string | null;
  originalPredictedCategory: string | null;
  isManuallyCorrected: boolean;
  isDemo: boolean;
  note: string | null;
}

export interface NewTransaction {
  title: string;
  amount: number;
  type: 'INCOME' | 'EXPENSE';
  date: string;
}

const toTransaction = (t: ApiTransaction): Transaction => ({
  id: t.id,
  merchant: t.merchant || t.title,
  amount: t.amount,
  date: new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
  category: t.category,
  type: t.type.toLowerCase() as Transaction['type'],
  paymentMethod: t.paymentMethod ?? undefined,
  upiId: t.upiId ?? undefined,
  originalPredictedCategory: t.originalPredictedCategory ?? undefined,
  isManuallyCorrected: t.isManuallyCorrected,
  isDemo: t.isDemo,
  note: t.note ?? undefined,
});

export const SavingsService = {
  getTransactions: async () => (await api.get<ApiTransaction[]>('/transactions', { limit: 200 })).map(toTransaction),
  addTransaction: (input: NewTransaction, idempotencyKey: string) =>
    api.post<ApiTransaction>('/transactions', input, { idempotencyKey }),
};
