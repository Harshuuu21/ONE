import { api } from '@/services/api';

export interface CashOverview {
  /** Below zero means more cash was spent than ONE knew about. */
  inHand: number;
  spentThisMonth: number;
  withdrawnThisMonth: number;
}

export interface CashEntry {
  title: string;
  amount: number;
  type: 'EXPENSE' | 'INCOME';
  /** YYYY-MM-DD */
  date: string;
  source: 'MANUAL' | 'RECEIPT';
}

export const CashService = {
  getOverview: () => api.get<CashOverview>('/cash'),
  count: (amount: number) => api.post<CashOverview>('/cash/count', { amount }),
  add: ({ date, ...entry }: CashEntry, idempotencyKey: string) =>
    api.post(
      '/transactions',
      // Today's entries keep the time, so they land in the right order
      { ...entry, paymentMethod: 'CASH', ...(date !== new Date().toLocaleDateString('en-CA') && { date }) },
      { idempotencyKey }
    ),
};
