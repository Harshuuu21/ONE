'use client';

import { useState } from 'react';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { useDemoData } from '@/hooks/useDemoData';
import type { UserPersona } from '@/services/demoDataService';

const PERSONAS: Record<UserPersona, { title: string; note: string }> = {
  WORKING_PROFESSIONAL: { title: 'Working', note: 'Monthly salary, rent, a car loan' },
  STUDENT: { title: 'Student', note: 'Allowance, food, an education loan' },
  FREELANCER: { title: 'Freelancer', note: 'Clients paying at different times' },
  BUSINESS_OWNER: { title: 'Business owner', note: 'Daily sales, stock, a business loan' },
};
const PERSONA_IDS = Object.keys(PERSONAS) as UserPersona[];

/** Creates, replaces and removes the made-up records. Nothing the member added is touched. */
export function DemoDataSettings() {
  const { status, summary, isResetting, error, resetDemoData, removeDemoData } = useDemoData();
  const [chosen, setChosen] = useState<UserPersona | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const isActive = status?.isInitialized ?? false;
  const persona = chosen ?? summary?.persona ?? status?.persona ?? 'WORKING_PROFESSIONAL';

  const run = async (action: () => Promise<boolean>, done: string) => {
    setMessage(null);
    if (await action()) setMessage(done);
  };

  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-muted-foreground">
        {isActive && summary
          ? `You are looking at ${summary.metrics.transactionsCount} made-up payments, ${summary.metrics.goalsCount} goals and ${summary.metrics.activeLoansCount} loans. Each one is marked Demo.`
          : 'There is no sample data in your account.'}{' '}
        Your own records are never changed.
      </p>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">Whose money should it look like?</legend>
        {PERSONA_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={persona === id}
            onClick={() => setChosen(id)}
            className={`rounded-2xl border p-4 text-left transition-colors ${
              persona === id ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card hover:border-primary/40'
            }`}
          >
            <span className="block text-sm font-medium">{PERSONAS[id].title}</span>
            <span className="mt-0.5 block text-xs opacity-80">{PERSONAS[id].note}</span>
          </button>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isResetting}
          onClick={() => run(() => resetDemoData(persona), 'New sample data is ready.')}
          className={PRIMARY_BUTTON}
        >
          {isResetting ? 'Working...' : isActive ? 'Replace sample data' : 'Create sample data'}
        </button>
        {isActive && (
          <button
            type="button"
            disabled={isResetting}
            onClick={() => run(removeDemoData, 'Sample data removed. Only your own records are left.')}
            className={`${SECONDARY_BUTTON} text-destructive`}
          >
            Remove it
          </button>
        )}
      </div>
      {(message ?? error) && (
        <p role="status" className={`text-sm ${error ? 'text-destructive' : 'text-primary'}`}>
          {error ?? message}
        </p>
      )}
    </div>
  );
}
