'use client';

import { useState } from 'react';
import { useResource } from '@/hooks/useResource';
import { errorMessage } from '@/services/api';
import { BankAccountsApi } from '../services/bankAccountsApi';
import { DiscoveredAccount } from '../types';

export function useBankAccounts() {
  const linked = useResource('banks/linked', BankAccountsApi.listLinkedAccounts);
  const [discovered, setDiscovered] = useState<DiscoveredAccount[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<DiscoveredAccount[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async <T>(action: () => Promise<T>): Promise<T> => {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    } finally {
      setBusy(false);
    }
  };

  const discover = (providerId: string, correlationId?: string) =>
    run(async () => {
      const accounts = await BankAccountsApi.discoverAccounts(providerId, correlationId);
      setDiscovered(accounts);
      setSelectedAccounts(accounts.filter((a) => !a.isAlreadyLinked));
      return accounts;
    });

  const toggleAccountSelection = (account: DiscoveredAccount) =>
    setSelectedAccounts((current) =>
      current.some((a) => a.accountRefNumber === account.accountRefNumber)
        ? current.filter((a) => a.accountRefNumber !== account.accountRefNumber)
        : [...current, account]
    );

  const linkSelected = (providerId: string, correlationId?: string) =>
    run(async () => {
      const result = await BankAccountsApi.linkAccounts(providerId, selectedAccounts, correlationId);
      await linked.reload(true);
      return result;
    });

  const delink = (accountId: string) =>
    run(async () => {
      await BankAccountsApi.delinkAccount(accountId);
      await linked.reload(true);
    });

  /** Asks the aggregator for fresh balances. Needs an active consent. */
  const sync = () =>
    run(async () => {
      await BankAccountsApi.syncAccounts();
      await linked.reload(true);
    });

  return {
    discovered,
    selectedAccounts,
    linkedAccounts: linked.data?.accounts ?? [],
    totalBalance: linked.data?.totalBalance ?? 0,
    loading: busy || linked.loading,
    error: error ?? linked.error,
    discover,
    toggleAccountSelection,
    setSelectedAccounts,
    linkSelected,
    delink,
    sync,
    fetchLinked: linked.reload,
    clearError: () => setError(null),
  };
}
