'use client';

import { useState } from 'react';
import { errorMessage } from '@/services/api';
import { SavingsService } from '../services/savings.service';

const FIELD = 'w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary';
const today = () => new Date().toLocaleDateString('en-CA');

/** Records cash or anything a linked bank does not show. ONE picks the category. */
export function AddTransactionForm({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [date, setDate] = useState(today);
  const [key] = useState(() => `transaction:${Date.now()}:${Math.random().toString(36).slice(2)}`);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await SavingsService.addTransaction({ title: title.trim(), amount: Number(amount), type, date }, key);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-4 space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Paid to or received from"
          aria-label="Paid to or received from"
          required
          className={`${FIELD} sm:col-span-2`}
        />
        <input
          type="number"
          min="1"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount (₹)"
          aria-label="Amount in rupees"
          required
          className={FIELD}
        />
        <input
          type="date"
          value={date}
          max={today()}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Date"
          required
          className={FIELD}
        />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center justify-between gap-2">
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'EXPENSE' | 'INCOME')}
          aria-label="Type"
          className="rounded-full border border-border bg-background px-3 py-1.5 text-xs"
        >
          <option value="EXPENSE">Expense</option>
          <option value="INCOME">Income</option>
        </select>
        <div className="flex gap-2">
          <button type="button" onClick={onDone} className="rounded-full px-4 py-1.5 text-xs text-muted-foreground">
            Cancel
          </button>
          <button
            disabled={saving}
            className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </form>
  );
}
