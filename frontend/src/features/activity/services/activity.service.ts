import { api } from '@/services/api';
import type { ActivityFilter, Transaction } from '../types';

const PAGE = 100;
const QUERY: Record<ActivityFilter, { type?: string; method?: string }> = {
  ALL: {},
  EXPENSE: { type: 'EXPENSE' },
  INCOME: { type: 'INCOME' },
  TRANSFER: { type: 'TRANSFER' },
  CASH: { method: 'CASH' },
};

export const ActivityService = {
  PAGE,
  list: (filter: ActivityFilter, search: string, limit: number) =>
    api.get<Transaction[]>('/transactions', { ...QUERY[filter], search: search || undefined, limit }),
  latest: (limit: number) => api.get<Transaction[]>('/transactions', { limit }),
  setRupeeAmount: (id: string, amount: number) => api.patch<Transaction>(`/transactions/${id}`, { amount }),
  remove: (id: string) => api.delete(`/transactions/${id}`),
};
