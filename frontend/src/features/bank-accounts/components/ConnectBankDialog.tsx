'use client';

import { useState } from 'react';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { Sheet } from '@/components/ui/sheet';
import { AAProviderSelector } from '@/features/account-aggregator/components/AAProviderSelector';
import { useAccountAggregator } from '@/features/account-aggregator/hooks/useAccountAggregator';
import { ConsentReviewModal } from '@/features/consent/components/ConsentReviewModal';
import { CONSENT_TERMS } from '@/features/consent/constants';
import { useConsent } from '@/features/consent/hooks/useConsent';
import { useBankAccounts } from '../hooks/useBankAccounts';
import { AccountDiscoveryList } from './AccountDiscoveryList';

type Step = 'SELECT_PROVIDER' | 'SELECT_ACCOUNTS' | 'REVIEW_CONSENT';

/** Links banks in three steps: choose an aggregator, choose accounts, approve data sharing. */
export function ConnectBankDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const banks = useBankAccounts();
  const aggregator = useAccountAggregator();
  const consent = useConsent(false);
  const [step, setStep] = useState<Step>('SELECT_PROVIDER');
  const [session, setSession] = useState<{ providerId: string; correlationId: string } | null>(null);

  const close = () => {
    setStep('SELECT_PROVIDER');
    setSession(null);
    onClose();
  };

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
      close();
    } catch {
      // Shown in the review window
    }
  };

  const available = banks.discovered.filter((a) => !a.isAlreadyLinked);
  const error = banks.error ?? aggregator.error;

  return (
    <>
      <Sheet
        isOpen={isOpen && step !== 'REVIEW_CONSENT'}
        onClose={close}
        title={step === 'SELECT_PROVIDER' ? 'Link a bank' : 'Which accounts?'}
        subtitle={
          step === 'SELECT_PROVIDER'
            ? 'Through an Account Aggregator, the system RBI set up for sharing bank data.'
            : 'These were found for your mobile number.'
        }
      >
        {step === 'SELECT_PROVIDER' ? (
          <AAProviderSelector
            providers={aggregator.providers}
            onContinue={chooseProvider}
            loading={aggregator.loading || banks.loading}
            error={error}
          />
        ) : (
          <div className="space-y-4">
            {available.length > 0 ? (
              <AccountDiscoveryList
                accounts={available}
                selectedAccounts={banks.selectedAccounts}
                onToggleAccount={banks.toggleAccountSelection}
              />
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">Every account found is already linked.</p>
            )}
            <FormError message={error} />
            <div className="flex gap-2">
              <button type="button" onClick={() => setStep('SELECT_PROVIDER')} className={SECONDARY_BUTTON}>
                Back
              </button>
              <button
                type="button"
                onClick={linkAccounts}
                disabled={banks.loading || banks.selectedAccounts.length === 0}
                className={`${PRIMARY_BUTTON} flex-1`}
              >
                {banks.loading ? 'Linking...' : `Link ${banks.selectedAccounts.length}`}
              </button>
            </div>
          </div>
        )}
      </Sheet>
      <ConsentReviewModal
        isOpen={isOpen && step === 'REVIEW_CONSENT'}
        onClose={close}
        onApprove={approve}
        loading={consent.loading || banks.loading}
        error={consent.error}
        providerName={aggregator.providers.find((p) => p.id === session?.providerId)?.name ?? 'your Account Aggregator'}
        selectedAccounts={banks.linkedAccounts}
      />
    </>
  );
}
