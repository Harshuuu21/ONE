'use client';

import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import type { AAProvider } from '../types';

interface AAProviderSelectorProps {
  providers: AAProvider[];
  onContinue: (selectedProviderId: string) => Promise<void>;
  loading?: boolean;
  error?: string | null;
}

export function AAProviderSelector({ providers, onContinue, loading = false, error = null }: AAProviderSelectorProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const selectedId = chosenId ?? providers.find((p) => p.isAvailable)?.id;

  return (
    <div className="space-y-4">
      <p className="flex gap-2.5 rounded-2xl bg-accent p-4 text-sm leading-relaxed text-accent-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        You sign in with the Account Aggregator, never with ONE. We never ask for a bank password, PIN or UPI PIN.
      </p>
      <div className="space-y-2" role="radiogroup" aria-label="Account Aggregator">
        {providers.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={selectedId === p.id}
            disabled={!p.isAvailable}
            onClick={() => setChosenId(p.id)}
            className={`w-full rounded-2xl border p-4 text-left transition-colors disabled:opacity-60 ${
              selectedId === p.id ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/40'
            }`}
          >
            <span className="block text-[15px] font-medium">{p.name}</span>
            <span className={`mt-0.5 block text-xs ${p.isSandbox ? 'font-medium text-warning' : 'text-muted-foreground'}`}>
              {p.isSandbox ? 'For testing. The banks and balances are made up.' : p.isAvailable ? p.description : 'Not available yet'}
            </span>
          </button>
        ))}
      </div>
      <FormError message={error} />
      <button
        type="button"
        onClick={() => selectedId && onContinue(selectedId)}
        disabled={!selectedId || loading}
        className={`${PRIMARY_BUTTON} w-full`}
      >
        {loading ? 'Finding your accounts...' : 'Continue'}
      </button>
    </div>
  );
}
