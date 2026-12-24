'use client';

import { useState } from 'react';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { formatDate } from '@/lib/utils/date';
import type { ConsentRecord } from '../types';

interface ConsentDetailCardProps {
  consent: ConsentRecord;
  onRevoke: (consentId: string, reason?: string) => Promise<boolean>;
}

export function ConsentDetailCard({ consent, onRevoke }: ConsentDetailCardProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const count = consent.accounts.length;

  const revoke = async () => {
    setBusy(true);
    await onRevoke(consent.id, 'Withdrawn by the member');
    setBusy(false);
  };

  return (
    <div className="rounded-3xl border border-border bg-card p-5">
      <p className="font-medium">ONE may read {count === 1 ? '1 account' : `${count} accounts`}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Through {consent.metadata?.providerName || consent.aaConnection?.providerName || 'your Account Aggregator'}, until{' '}
        {formatDate(consent.validUntil)}. Reading only: ONE cannot move your money.
      </p>
      {isConfirming ? (
        <div className="mt-4 rounded-2xl bg-secondary/60 p-4">
          <p className="text-sm">New payments from these accounts will stop coming in through the aggregator.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setIsConfirming(false)} disabled={busy} className={`${SECONDARY_BUTTON} flex-1`}>
              Keep it
            </button>
            <button type="button" onClick={revoke} disabled={busy} className={`${PRIMARY_BUTTON} flex-1 bg-destructive`}>
              {busy ? 'Stopping...' : 'Withdraw'}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setIsConfirming(true)} className={`${SECONDARY_BUTTON} mt-4 text-destructive`}>
          Withdraw consent
        </button>
      )}
    </div>
  );
}
