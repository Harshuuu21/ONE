'use client';

import { useState } from 'react';
import { chip, FIELD, LABEL, PRIMARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { Sheet } from '@/components/ui/sheet';
import { currency } from '@/lib/utils/currency';
import { errorMessage } from '@/services/api';
import type { CreateGoalPayload } from '../types';

const CATEGORIES = ['Emergency', 'Travel', 'Tech', 'Living', 'Vehicle', 'Education', 'Passion', 'Milestone'];
const MONTHS = [6, 12, 18, 24, 36];
const IDEAS = [
  { title: 'Safety net', category: 'Emergency', target: 100000 },
  { title: 'New phone', category: 'Tech', target: 30000 },
  { title: 'Goa with friends', category: 'Travel', target: 25000 },
  { title: 'Rent deposit', category: 'Living', target: 80000 },
];
const DAY_MS = 86_400_000;

interface CreateGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateGoalPayload) => Promise<unknown>;
}

export function CreateGoalModal({ isOpen, onClose, onSubmit }: CreateGoalModalProps) {
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="New goal" subtitle="ONE works out what to put aside each month.">
      {isOpen && <GoalForm onSubmit={onSubmit} />}
    </Sheet>
  );
}

function GoalForm({ onSubmit }: { onSubmit: CreateGoalModalProps['onSubmit'] }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [target, setTarget] = useState('');
  const [saved, setSaved] = useState('');
  const [months, setMonths] = useState(12);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remaining = Math.max(0, Number(target) - Number(saved));
  const monthly = Math.ceil(remaining / months);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const deadline = new Date(Date.now() + months * 30 * DAY_MS);
    try {
      await onSubmit({
        title: title.trim(),
        category,
        target: Number(target),
        saved: Number(saved) || 0,
        monthly,
        deadline: deadline.toISOString(),
        tone: `By ${deadline.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`,
      });
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {IDEAS.map((idea) => (
          <button
            key={idea.title}
            type="button"
            onClick={() => {
              setTitle(idea.title);
              setCategory(idea.category);
              setTarget(String(idea.target));
            }}
            className={chip(false)}
          >
            {idea.title}
          </button>
        ))}
      </div>
      <label className="block">
        <span className={LABEL}>What are you saving for?</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New phone"
          minLength={2}
          maxLength={100}
          required
          className={FIELD}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={LABEL}>It costs (₹)</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="30000"
            required
            className={FIELD}
          />
        </label>
        <label className="block">
          <span className={LABEL}>Saved so far (₹)</span>
          <input
            type="number"
            inputMode="numeric"
            min="0"
            max={target ? Number(target) - 1 : undefined}
            value={saved}
            onChange={(e) => setSaved(e.target.value)}
            placeholder="0"
            className={FIELD}
          />
        </label>
      </div>
      <fieldset>
        <legend className={LABEL}>In how long?</legend>
        <div className="flex flex-wrap gap-2">
          {MONTHS.map((m) => (
            <button key={m} type="button" onClick={() => setMonths(m)} className={chip(months === m)}>
              {m} months
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className={LABEL}>Type</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={FIELD}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {monthly > 0 && (
        <p className="rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
          Put aside <strong>{currency(monthly)}</strong> a month to get there in {months} months.
        </p>
      )}
      <FormError message={error} />
      <button disabled={saving || monthly === 0} className={`${PRIMARY_BUTTON} w-full`}>
        {saving ? 'Saving...' : 'Create goal'}
      </button>
    </form>
  );
}
