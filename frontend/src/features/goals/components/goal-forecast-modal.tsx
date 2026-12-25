'use client';

import { useState } from 'react';
import { FIELD, LABEL, PRIMARY_BUTTON, chip } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { Sheet } from '@/components/ui/sheet';
import { currency } from '@/lib/utils/currency';
import { errorMessage } from '@/services/api';
import type { Goal } from '../types';

const STEPS = [500, 1000, 2500, 5000];

const finishMonth = (months: number) => {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
};

interface GoalForecastModalProps {
  goal: Goal | null;
  onClose: () => void;
  onApplyPace: (goalId: string, monthly: number) => Promise<void>;
}

/** Shows what saving faster or slower does to the finish date. */
export function GoalForecastModal({ goal, onClose, onApplyPace }: GoalForecastModalProps) {
  return (
    <Sheet isOpen={goal !== null} onClose={onClose} title="Change the pace" subtitle={goal?.title}>
      {goal && <PaceForm key={goal.id} goal={goal} onClose={onClose} onApplyPace={onApplyPace} />}
    </Sheet>
  );
}

function PaceForm({ goal, onClose, onApplyPace }: GoalForecastModalProps & { goal: Goal }) {
  const [monthly, setMonthly] = useState(String(goal.monthly));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remaining = Math.max(0, goal.target - goal.saved);
  const amount = Number(monthly);
  const before = goal.monthly > 0 ? Math.ceil(remaining / goal.monthly) : null;
  const after = amount > 0 ? Math.ceil(remaining / amount) : null;
  const gained = before !== null && after !== null ? before - after : 0;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onApplyPace(goal.id, amount);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <label className="block">
        <span className={LABEL}>Put aside each month (₹)</span>
        <input
          type="number"
          inputMode="numeric"
          min="1"
          value={monthly}
          onChange={(e) => setMonthly(e.target.value)}
          required
          className={FIELD}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {STEPS.map((step) => (
          <button key={step} type="button" onClick={() => setMonthly(String(goal.monthly + step))} className={chip(amount === goal.monthly + step)}>
            +{currency(step)}
          </button>
        ))}
      </div>
      {after !== null && (
        <p className="rounded-2xl bg-accent p-4 text-sm leading-relaxed text-accent-foreground">
          You would finish in <strong>{finishMonth(after)}</strong>
          {gained !== 0 && `, ${Math.abs(gained)} ${Math.abs(gained) === 1 ? 'month' : 'months'} ${gained > 0 ? 'sooner' : 'later'} than now`}
          .
        </p>
      )}
      <FormError message={error} />
      <button disabled={saving || amount === goal.monthly} className={`${PRIMARY_BUTTON} w-full`}>
        {saving ? 'Saving...' : 'Save'}
      </button>
    </form>
  );
}
