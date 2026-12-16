'use client';

import { useState } from 'react';
import { SceneHeader } from '@/components/common/scene-header';
import { useBankAccounts } from '@/features/bank-accounts';
import { ConnectBankDialog } from '@/features/bank-accounts/components/ConnectBankDialog';
import { LinkedAccountsView } from '@/features/bank-accounts/components/LinkedAccountsView';
import { useDemoData } from '@/hooks/useDemoData';

export function WalletView() {
  const { linkedAccounts, totalBalance, loading, error, sync, fetchLinked, delink } = useBankAccounts();
  const { summary } = useDemoData();
  const [isConnecting, setIsConnecting] = useState(false);

  const hasAccounts = linkedAccounts.length > 0;
  const demoBalance = hasAccounts ? null : (summary?.financials.closingBalance ?? null);

  return (
    <div className="space-y-8">
      <SceneHeader
        eyebrow="Financial Accounts"
        title="Wallet &amp; Connected Banks"
        subtitle="Your linked accounts in one place, shared through the Account Aggregator framework."
      />

      {error && (
        <div className="p-3.5 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
          {error}
        </div>
      )}

      <LinkedAccountsView
        accounts={linkedAccounts}
        totalBalance={demoBalance ?? totalBalance}
        isDemoBalance={demoBalance !== null}
        loading={loading}
        onRefresh={() => (hasAccounts ? sync().catch(() => undefined) : fetchLinked())}
        onDelink={(id) => delink(id).catch(() => undefined)}
        onConnectMore={() => setIsConnecting(true)}
      />

      {isConnecting && <ConnectBankDialog onClose={() => setIsConnecting(false)} />}
    </div>
  );
}
