'use client';

import { useState } from 'react';
import { Building2, Landmark, Plus, RefreshCw } from 'lucide-react';
import { SceneHeader } from '@/components/common/scene-header';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { Sheet } from '@/components/ui/sheet';
import { useAccountAggregator } from '@/features/account-aggregator/hooks/useAccountAggregator';
import { useBankAccounts } from '@/features/bank-accounts';
import { ConnectBankDialog } from '@/features/bank-accounts/components/ConnectBankDialog';
import { CashCard } from '@/features/cash';
import { useResource } from '@/hooks/useResource';
import { currency } from '@/lib/utils/currency';
import { timeAgo } from '@/lib/utils/date';
import { WalletService } from '../services/wallet.service';

interface Row {
  id: string;
  bankName: string;
  accountNumberMasked: string;
  balance: number;
  /** Where the balance comes from, so nobody mistakes a sample for their own money. */
  source: string;
  isSample: boolean;
  onRemove?: () => void;
}

export function WalletView() {
  const banks = useBankAccounts();
  const { providers } = useAccountAggregator();
  const seen = useResource('accounts', WalletService.listAccounts);
  const [isConnecting, setIsConnecting] = useState(false);
  const [removing, setRemoving] = useState<Row | null>(null);

  const available = providers.filter((p) => p.isAvailable);
  const isTestOnly = available.length > 0 && available.every((p) => p.isSandbox);

  const rows: Row[] = [
    ...(seen.data ?? [])
      .filter((a) => a.balanceAt && !a.aaConnectionId)
      .map((a) => ({
        id: a.id,
        bankName: a.bankName,
        accountNumberMasked: a.accountNumberMasked,
        balance: a.balance,
        source: `From your bank's message, ${timeAgo(a.balanceAt!).toLowerCase()}`,
        isSample: false,
      })),
    ...banks.linkedAccounts.map((a) => ({
      id: a.id,
      bankName: a.bankName,
      accountNumberMasked: a.accountNumberMasked,
      balance: a.balance,
      source: isTestOnly
        ? 'Test bank, not real money'
        : a.lastSyncedAt
          ? `Linked, updated ${timeAgo(a.lastSyncedAt).toLowerCase()}`
          : 'Linked, not updated yet',
      isSample: isTestOnly,
      onRemove: () => void banks.delink(a.id).catch(() => undefined),
    })),
  ];
  const real = rows.filter((r) => !r.isSample);
  const total = real.reduce((sum, r) => sum + r.balance, 0);

  return (
    <div className="max-w-3xl space-y-4">
      <SceneHeader
        title="Accounts"
        subtitle="What is in your banks and in your pocket."
        action={
          available.length > 0 && (
            <button type="button" onClick={() => setIsConnecting(true)} className={PRIMARY_BUTTON}>
              <Plus className="size-4" /> Link a bank
            </button>
          )
        }
      />

      {real.length > 0 && (
        <section className="rounded-3xl bg-primary p-6 text-primary-foreground">
          <p className="text-sm opacity-80">In your banks</p>
          <p className="mt-1 font-serif text-4xl font-medium tabular-nums">{currency(total)}</p>
          <p className="mt-2 text-sm opacity-85">Based on the newest figure from each bank.</p>
        </section>
      )}

      <CashCard />

      {(banks.error ?? seen.error) && <p className="text-sm text-destructive">{banks.error ?? seen.error}</p>}

      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-semibold">Banks</h2>
          {banks.linkedAccounts.length > 0 && (
            <button
              type="button"
              onClick={() => banks.sync().catch(() => undefined)}
              disabled={banks.loading}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary disabled:opacity-50"
            >
              <RefreshCw className={`size-4 ${banks.loading ? 'animate-spin' : ''}`} /> Update
            </button>
          )}
        </div>
        {rows.length === 0 && !seen.data ? (
          seen.loading && <div className="h-40 animate-pulse rounded-3xl border border-border bg-card" />
        ) : rows.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border p-8 text-center">
            <Landmark className="mx-auto size-7 text-muted-foreground" />
            <p className="mt-3 font-medium">No balances yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              With automatic tracking on, a bank appears here the first time it tells you your balance.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-3xl border border-border bg-card">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center gap-3 p-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                  <Building2 className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {row.bankName}
                  </p>
                  <p className={`text-xs ${row.isSample ? 'font-medium text-warning' : 'text-muted-foreground'}`}>
                    ••{row.accountNumberMasked.slice(-4)} · {row.source}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{currency(row.balance)}</p>
                  {row.onRemove && (
                    <button
                      type="button"
                      onClick={() => setRemoving(row)}
                      className="-mb-3 inline-flex min-h-11 items-center text-xs font-medium text-muted-foreground hover:text-destructive"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {providers.length > 0 && available.length === 0 && (
          <p className="mt-3 px-1 text-sm text-muted-foreground">
            Linking a bank directly is not open yet. Until then, ONE uses the balances in your bank&apos;s messages.
          </p>
        )}
      </section>

      <Sheet isOpen={removing !== null} onClose={() => setRemoving(null)} title={`Remove ${removing?.bankName ?? ''}?`}>
        <p className="text-sm text-muted-foreground">
          The account disappears from ONE. Payments already in your list stay. To stop data sharing as well, withdraw your
          consent in Settings.
        </p>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => setRemoving(null)} className={`${SECONDARY_BUTTON} flex-1`}>
            Keep it
          </button>
          <button
            type="button"
            onClick={() => {
              removing?.onRemove?.();
              setRemoving(null);
            }}
            className={`${PRIMARY_BUTTON} flex-1 bg-destructive`}
          >
            Remove
          </button>
        </div>
      </Sheet>

      <ConnectBankDialog isOpen={isConnecting} onClose={() => setIsConnecting(false)} />
    </div>
  );
}
