'use client';

import { useState } from 'react';
import { Tag, Trash2 } from 'lucide-react';
import { ConfirmDelete } from '@/components/ui/confirm-delete';
import { FIELD, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { Sheet } from '@/components/ui/sheet';
import { formatDate, formatTime } from '@/lib/utils/date';
import { errorMessage } from '@/services/api';
import { categoryLabel, methodLabel, needsRupeeAmount, statusNote } from '../labels';
import { ActivityService } from '../services/activity.service';
import type { Transaction } from '../types';
import { amountLabel } from './TransactionRow';

/** How ONE learned about a payment, in the words a member would use. */
const SOURCES: Record<string, string> = {
  MANUAL: 'You added it',
  RECEIPT: 'Read from a receipt photo',
  WIDGET: 'Added from the home screen',
  SMS: 'Bank message on your phone',
  NOTIFICATION: 'Payment app notification on your phone',
  ACCOUNT_AGGREGATOR: 'Your linked bank',
  DEMO: 'Sample data',
};

/** Entries the member made can be deleted. What a bank reported stays. */
const REMOVABLE = ['MANUAL', 'RECEIPT', 'WIDGET'];

export function TransactionSheet({
  transaction: t,
  onClose,
  onEditCategory,
}: {
  transaction: Transaction | null;
  onClose: () => void;
  onEditCategory: (t: Transaction) => void;
}) {
  return (
    <Sheet isOpen={t !== null} onClose={onClose} title={t?.merchant || t?.title || ''} subtitle={t && amountLabel(t)}>
      {t && <Details key={t.id} transaction={t} onClose={onClose} onEditCategory={onEditCategory} />}
    </Sheet>
  );
}

function Details({
  transaction: t,
  onClose,
  onEditCategory,
}: {
  transaction: Transaction;
  onClose: () => void;
  onEditCategory: (t: Transaction) => void;
}) {
  const [rupees, setRupees] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  const rows = [
    ['When', `${formatDate(t.date)}, ${formatTime(t.date)}`],
    ['Category', categoryLabel(t.category)],
    ['Paid by', methodLabel(t.paymentMethod)],
    ['Account', t.accountHint && `ending ${t.accountHint}`],
    ['UPI ID', t.upiId],
    ['Status', statusNote(t)?.text],
    ['Found by', t.isDemo ? SOURCES.DEMO : SOURCES[t.source]],
    ['Note', t.note],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <div className="space-y-5">
      <dl className="divide-y divide-border rounded-2xl border border-border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6 px-4 py-3 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      {needsRupeeAmount(t) && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => ActivityService.setRupeeAmount(t.id, Number(rupees)));
          }}
          className="space-y-3 rounded-2xl bg-secondary/60 p-4"
        >
          <label className="block">
            <span className={LABEL}>How much was it in rupees?</span>
            <input
              type="number"
              inputMode="decimal"
              min="1"
              step="0.01"
              value={rupees}
              onChange={(e) => setRupees(e.target.value)}
              placeholder="₹"
              required
              className={FIELD}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Your bank only told us the price in {t.originalCurrency}. It counts towards your spending once this is filled in.
          </p>
          <button disabled={saving} className={`${PRIMARY_BUTTON} w-full`}>
            Save
          </button>
        </form>
      )}

      <FormError message={error} />
      {isDeleting ? (
        <ConfirmDelete
          question="Delete this entry for good?"
          busy={saving}
          onKeep={() => setIsDeleting(false)}
          onDelete={() => run(() => ActivityService.remove(t.id))}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {t.type === 'EXPENSE' && (
            <button type="button" onClick={() => onEditCategory(t)} className={`${SECONDARY_BUTTON} flex-1`}>
              <Tag className="size-4" /> Change category
            </button>
          )}
          {REMOVABLE.includes(t.source) && !t.isDemo && (
            <button
              type="button"
              onClick={() => setIsDeleting(true)}
              className={`${SECONDARY_BUTTON} flex-1 text-destructive`}
            >
              <Trash2 className="size-4" /> Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}
