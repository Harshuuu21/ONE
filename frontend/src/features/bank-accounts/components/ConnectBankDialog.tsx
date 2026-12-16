'use client';

import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useAccountAggregator } from '@/features/account-aggregator/hooks/useAccountAggregator';
import { AAProviderSelector } from '@/features/account-aggregator/components/AAProviderSelector';
import { ConsentReviewModal } from '@/features/consent/components/ConsentReviewModal';
import { CONSENT_TERMS } from '@/features/consent/constants';
import { useConsent } from '@/features/consent/hooks/useConsent';
import { useBankAccounts } from '../hooks/useBankAccounts';
import { AccountDiscoveryList } from './AccountDiscoveryList';

type Step = 'SELECT_PROVIDER' | 'SELECT_ACCOUNTS' | 'REVIEW_CONSENT';

/** Links banks in three steps: choose an aggregator, choose accounts, approve data sharing. */
export function ConnectBankDialog({ onClose }: { onClose: () => void }) {
  const banks = useBankAccounts();
  const aggregator = useAccountAggregator();
  const consent = useConsent(false);
  const [step, setStep] = useState<Step>('SELECT_PROVIDER');
  const [session, setSession] = useState<{ providerId: string; correlationId: string } | null>(null);

  const chooseProvider = async (providerId: string) => {
    try {
      const { correlationId } = await aggregator.initiate(providerId);
      setSession({ providerId, correlationId });
      await banks.discover(providerId, correlationId);
      setStep('SELECT_ACCOUNTS');
    } catch {
      // The hooks keep the message and it is shown below
    }
  };

  const linkAccounts = async () => {
    if (!session) return;
    try {
      await banks.linkSelected(session.providerId, session.correlationId);
      setStep('REVIEW_CONSENT');
    } catch {
      // Shown below
    }
  };

  const approve = async () => {
    if (!session) return;
    try {
      await consent.grantConsent({
        ...CONSENT_TERMS,
        providerId: session.providerId,
        accountIds: banks.linkedAccounts.map((a) => a.id),
      });
      onClose();
    } catch {
      // Shown in the review window
    }
  };

  if (step === 'REVIEW_CONSENT') {
    return (
      <ConsentReviewModal
        isOpen
        onClose={onClose}
        onApprove={approve}
        loading={consent.loading || banks.loading}
        error={consent.error}
        providerName={aggregator.providers.find((p) => p.id === session?.providerId)?.name ?? 'Account Aggregator'}
        selectedAccounts={banks.linkedAccounts}
      />
    );
  }

  const isChoosingProvider = step === 'SELECT_PROVIDER';
  const available = banks.discovered.filter((a) => !a.isAlreadyLinked);
  const error = banks.error ?? aggregator.error;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-xl font-serif font-bold text-foreground">
              {isChoosingProvider ? 'Link Bank via Account Aggregator' : 'Select Bank Accounts'}
            </h3>
            <p className="text-xs text-muted-foreground">
              {isChoosingProvider
                ? 'Choose an RBI-regulated Account Aggregator'
                : 'Choose accounts discovered for your mobile number'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        {isChoosingProvider ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-primary/5 border border-primary/20 p-4 text-xs text-muted-foreground flex items-start gap-2.5">
              <ShieldCheck className="size-4 shrink-0 text-primary mt-0.5" />
              <span>ONE never sees or asks for your netbanking password, card PIN, UPI PIN or AA PIN.</span>
            </div>
            <AAProviderSelector
              providers={aggregator.providers}
              onContinue={chooseProvider}
              loading={aggregator.loading || banks.loading}
              error={error}
            />
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div className="p-3.5 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                {error}
              </div>
            )}
            {available.length > 0 ? (
              <AccountDiscoveryList
                accounts={available}
                selectedAccounts={banks.selectedAccounts}
                onToggleAccount={banks.toggleAccountSelection}
                onSelectAll={() => banks.setSelectedAccounts(available)}
                onDeselectAll={() => banks.setSelectedAccounts([])}
              />
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Every account found for your mobile number is already linked.
              </p>
            )}
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setStep('SELECT_PROVIDER')}
                className="px-4 py-2.5 rounded-xl border border-border bg-card text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Back
              </button>
              <button
                type="button"
                onClick={linkAccounts}
                disabled={banks.loading || banks.selectedAccounts.length === 0}
                className="px-6 py-2.5 rounded-xl bg-primary text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-all"
              >
                {banks.loading ? 'Linking Accounts...' : `Link ${banks.selectedAccounts.length} Account(s)`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
