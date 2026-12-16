'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BadgeCheck } from 'lucide-react';
import { IdentityVerificationScreen } from '@/features/setup/components/screens/4-identity-verification';
import { RepaymentAuthScreen } from '@/features/setup/components/screens/9-repayment-auth';
import { useResource } from '@/hooks/useResource';
import { SettingsService } from '../services/settings.service';

const ACTION = 'text-xs font-medium text-primary hover:underline';

/** The checks needed before borrowing, with a way to finish any that were skipped during setup. */
export function BorrowingChecks() {
  const { data, error, reload } = useResource('setup-status', SettingsService.getSetupStatus);
  const [open, setOpen] = useState<'identity' | 'autopay' | null>(null);

  const finish = () => {
    setOpen(null);
    void reload(true);
  };

  const checks = [
    {
      label: 'Verified identity',
      isDone: data?.identityVerified,
      action: <button type="button" onClick={() => setOpen('identity')} className={ACTION}>Verify</button>,
    },
    {
      label: 'Linked bank account',
      isDone: data?.bankLinked,
      action: <Link href="/wallet" className={ACTION}>Link in Wallet</Link>,
    },
    {
      label: 'AutoPay for repayments',
      isDone: data?.mandateActive,
      action: <button type="button" onClick={() => setOpen('autopay')} className={ACTION}>Set up</button>,
    },
  ];

  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Borrowing checks</h4>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {data && (
        <div className="divide-y divide-border rounded-2xl border border-border bg-background text-xs">
          {checks.map((check) => (
            <div key={check.label} className="flex items-center justify-between p-4">
              <span>{check.label}</span>
              {check.isDone ? (
                <span className="inline-flex items-center gap-1 text-primary">
                  <BadgeCheck className="size-4" /> Done
                </span>
              ) : (
                check.action
              )}
            </div>
          ))}
        </div>
      )}
      {open && (
        <div className="rounded-2xl border border-border bg-background p-6">
          {open === 'identity' ? <IdentityVerificationScreen onNext={finish} /> : <RepaymentAuthScreen onNext={finish} />}
        </div>
      )}
    </div>
  );
}
