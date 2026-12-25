'use client';

import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { Sheet } from '@/components/ui/sheet';
import type { DiscoveredAccount } from '@/features/bank-accounts/types';
import { CONSENT_TERMS } from '../constants';

interface ConsentReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApprove: () => void;
  loading?: boolean;
  error?: string | null;
  providerName: string;
  selectedAccounts: DiscoveredAccount[];
}

export function ConsentReviewModal({
  isOpen,
  onClose,
  onApprove,
  loading = false,
  error = null,
  providerName,
  selectedAccounts,
}: ConsentReviewModalProps) {
  const terms = [
    ['What ONE reads', 'Payments, balances and account details'],
    ['What for', 'Showing and planning your own money'],
    ['How often', 'Once a day'],
    ['For how long', `${CONSENT_TERMS.durationDays} days, or until you stop it in Settings`],
    ['Through', providerName],
    ['Accounts', selectedAccounts.map((a) => `${a.bankName} ${a.accountNumberMasked}`).join(', ')],
  ];
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="May ONE read these accounts?"
      subtitle="Reading only. ONE can never move your money."
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={loading} className={`${SECONDARY_BUTTON} flex-1`}>
            No
          </button>
          <button
            type="button"
            onClick={onApprove}
            disabled={loading || selectedAccounts.length === 0}
            className={`${PRIMARY_BUTTON} flex-1`}
          >
            {loading ? 'Saving...' : 'Yes, allow'}
          </button>
        </div>
      }
    >
      <dl className="divide-y divide-border rounded-2xl border border-border">
        {terms.map(([label, value]) => (
          <div key={label} className="px-4 py-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <FormError message={error} className="mt-3" />
    </Sheet>
  );
}
