import { api } from '@/services/api';

/** A bank account ONE knows a balance for. */
export interface KnownAccount {
  id: string;
  bankName: string;
  accountNumberMasked: string;
  balance: number;
  /** Set when a bank message printed this balance. */
  balanceAt: string | null;
  /** Set when the account came through an Account Aggregator. */
  aaConnectionId: string | null;
}

export const WalletService = {
  listAccounts: () => api.get<KnownAccount[]>('/accounts'),
};
