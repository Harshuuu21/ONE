import { api } from '@/services/api';
import { DiscoveredAccount, LinkedAccountsResponse, LinkedBankAccount } from '../types';

export const BankAccountsApi = {
  discoverAccounts: (providerId: string, correlationId?: string) =>
    api.post<DiscoveredAccount[]>('/banks/discover', { providerId, correlationId }),

  /** Sends only the account references. Names and balances come from the aggregator, not the browser. */
  linkAccounts: (providerId: string, accounts: DiscoveredAccount[], correlationId?: string) =>
    api.post<{ linkedCount: number; accounts: LinkedBankAccount[] }>('/banks/accounts/link', {
      providerId,
      correlationId,
      accounts: accounts.map(({ accountRefNumber }) => ({ accountRefNumber })),
    }),

  listLinkedAccounts: () => api.get<LinkedAccountsResponse>('/banks/linked'),
  syncAccounts: () => api.post('/banks/sync'),
  delinkAccount: (accountId: string) => api.delete(`/banks/accounts/${accountId}`),
};
