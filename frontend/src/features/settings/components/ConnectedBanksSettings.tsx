'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { useBankAccounts } from '@/features/bank-accounts';
import { ConsentDetailCard, ConsentHistoryList, ConsentReviewModal, useConsent } from '@/features/consent';
import { CONSENT_TERMS } from '@/features/consent/constants';

/** The only aggregator connected today. */
const SANDBOX_PROVIDER = 'SAHAMATI_MOCK';

/** What ONE may read from linked banks. Adding and removing banks happens on the Accounts page. */
export function ConnectedBanksSettings() {
  const { linkedAccounts, loading } = useBankAccounts();
  const { consents, activeConsent, revokeConsent, grantConsent, ...consent } = useConsent();
  const [isReviewing, setIsReviewing] = useState(false);
  const events = consents[0]?.events ?? [];

  const approve = async () => {
    try {
      await grantConsent({
        ...CONSENT_TERMS,
        providerId: SANDBOX_PROVIDER,
        accountIds: linkedAccounts.map((a) => a.id),
      });
      setIsReviewing(false);
    } catch {
      // The window stays open and shows the reason
    }
  };

  return (
    <div className="space-y-5">
      {activeConsent ? (
        <ConsentDetailCard consent={activeConsent} onRevoke={revokeConsent} />
      ) : (
        <div className="rounded-3xl border border-border bg-card p-5">
          <p className="font-medium">{linkedAccounts.length > 0 ? 'ONE may not read your banks right now' : 'No bank is linked'}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {linkedAccounts.length > 0
              ? 'Your linked accounts stay in the list, but nothing new comes in until you allow it again.'
              : 'You do not need this for automatic tracking on your phone.'}
          </p>
          {linkedAccounts.length > 0 && (
            <button type="button" onClick={() => setIsReviewing(true)} disabled={loading} className={`${PRIMARY_BUTTON} mt-4`}>
              Allow again
            </button>
          )}
        </div>
      )}
      <Link href="/wallet" className={SECONDARY_BUTTON}>
        Manage accounts
      </Link>
      {consent.error && !isReviewing && <p className="text-sm text-destructive">{consent.error}</p>}
      {events.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">History</h2>
          <ConsentHistoryList events={events} />
        </section>
      )}
      <ConsentReviewModal
        isOpen={isReviewing}
        onClose={() => setIsReviewing(false)}
        onApprove={approve}
        loading={consent.loading}
        error={consent.error}
        providerName="the test Account Aggregator"
        selectedAccounts={linkedAccounts}
      />
    </div>
  );
}
