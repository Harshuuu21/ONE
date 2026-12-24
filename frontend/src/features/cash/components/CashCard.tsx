'use client';

import { useState } from 'react';
import { Banknote } from 'lucide-react';
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { useResource } from '@/hooks/useResource';
import { currency } from '@/lib/utils/currency';
import { errorMessage } from '@/services/api';
import { CashService } from '../services/cash.service';

/** The cash in the member's pocket: ATM withdrawals minus what they spent in cash. */
export function CashCard() {
  const { data, setData, error } = useResource('cash', CashService.getOverview);
  const [counted, setCounted] = useState('');
  const [isCounting, setIsCounting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!data) {
    return error ? (
      <p className="text-sm text-destructive">{error}</p>
    ) : (
      <div className="h-32 animate-pulse rounded-3xl border border-border bg-card" />
    );
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaveError(null);
    try {
      setData(await CashService.count(Number(counted)));
      setIsCounting(false);
      setCounted('');
    } catch (err) {
      setSaveError(errorMessage(err));
    }
  };

  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Banknote className="size-4" /> Cash with you
          </p>
          <p className="mt-1 font-serif text-3xl font-medium tabular-nums">{currency(Math.max(0, data.inHand))}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            This month: {currency(data.withdrawnThisMonth)} taken out, {currency(data.spentThisMonth)} spent
          </p>
        </div>
        {!isCounting && (
          <button type="button" onClick={() => setIsCounting(true)} className={SECONDARY_BUTTON}>
            Count
          </button>
        )}
      </div>
      {data.inHand < 0 && (
        <p className="mt-3 text-sm text-warning">
          You spent {currency(-data.inHand)} more cash than ONE knew you had. Count your cash to put it right.
        </p>
      )}
      {isCounting && (
        <form onSubmit={save} className="mt-4 flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={counted}
            onChange={(e) => setCounted(e.target.value)}
            placeholder="How much do you have now?"
            aria-label="Cash you have now, in rupees"
            required
            autoFocus
            className={FIELD}
          />
          <button className={PRIMARY_BUTTON}>Save</button>
        </form>
      )}
      {saveError && <p className="mt-2 text-sm text-destructive">{saveError}</p>}
    </section>
  );
}
