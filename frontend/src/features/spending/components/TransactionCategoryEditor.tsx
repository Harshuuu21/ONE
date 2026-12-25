'use client';

import { useState } from 'react';
import { chip, PRIMARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { Sheet } from '@/components/ui/sheet';
import { errorMessage } from '@/services/api';
import { SpendingApi } from '../services/spendingApi';
import type { SpendingCategory } from '../types/spending.types';

const CATEGORIES: { id: SpendingCategory; label: string }[] = [
  { id: 'FOOD', label: 'Food' },
  { id: 'GROCERIES', label: 'Groceries' },
  { id: 'SHOPPING', label: 'Shopping' },
  { id: 'TRANSPORT', label: 'Transport' },
  { id: 'PETROL', label: 'Fuel' },
  { id: 'BILLS_UTILITIES', label: 'Bills' },
  { id: 'RENT', label: 'Rent' },
  { id: 'MEDICINE', label: 'Medicine' },
  { id: 'SUBSCRIPTION', label: 'Subscriptions' },
  { id: 'ENTERTAINMENT', label: 'Entertainment' },
  { id: 'OUTING', label: 'Going out' },
  { id: 'TRAVEL', label: 'Travel' },
  { id: 'EDUCATION', label: 'Education' },
  { id: 'INSURANCE', label: 'Insurance' },
  { id: 'INVESTMENT', label: 'Investments' },
  { id: 'MISCELLANEOUS', label: 'Other' },
];

export interface EditableTransaction {
  id: string;
  title: string;
  merchant: string | null;
  category: string;
  upiId: string | null;
}

const PERSONAL_DOMAINS = ['@paytm', '@okaxis', '@oksbi', '@okhdfcbank', '@okicici', '@ybl', '@axl', '@apl'];

/** A person's UPI ID says nothing about what the next payment to them is for. */
const isPersonal = (upiId: string | null) =>
  upiId !== null &&
  (PERSONAL_DOMAINS.some((domain) => upiId.toLowerCase().trim().endsWith(domain)) || upiId.replace(/\D/g, '').length >= 10);

export function TransactionCategoryEditor({
  transaction,
  onClose,
}: {
  transaction: EditableTransaction | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      isOpen={transaction !== null}
      onClose={onClose}
      title="Change category"
      subtitle={transaction?.merchant || transaction?.title}
    >
      {transaction && <Editor key={transaction.id} transaction={transaction} onClose={onClose} />}
    </Sheet>
  );
}

function Editor({ transaction, onClose }: { transaction: EditableTransaction; onClose: () => void }) {
  const [category, setCategory] = useState(transaction.category);
  const [isRemembered, setIsRemembered] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canRemember = Boolean(transaction.merchant) && !isPersonal(transaction.upiId);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await SpendingApi.correctCategory(transaction.id, {
        newCategory: category as SpendingCategory,
        rememberMerchantMapping: isRemembered && canRemember,
      });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" onClick={() => setCategory(c.id)} className={chip(category === c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      {canRemember && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={isRemembered}
            onChange={(e) => setIsRemembered(e.target.checked)}
            className="size-5 accent-primary"
          />
          Always use this for {transaction.merchant}
        </label>
      )}
      <FormError message={error} />
      <button
        type="button"
        onClick={save}
        disabled={saving || category === transaction.category}
        className={`${PRIMARY_BUTTON} w-full`}
      >
        {saving ? 'Saving...' : 'Save'}
      </button>
    </div>
  );
}
