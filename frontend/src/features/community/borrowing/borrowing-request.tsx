'use client';

import { useState } from 'react';
import { ArrowRight, HandHeart } from 'lucide-react';
import { CommunityService } from '../services/community.service';
import type { CreateBorrowRequestPayload } from '../types';

interface BorrowingRequestProps {
  onSubmitPayload?: (payload: CreateBorrowRequestPayload) => Promise<any>;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function BorrowingRequest({ onSubmitPayload, onSuccess, onCancel }: BorrowingRequestProps) {
  const [reason, setReason] = useState('');
  const [story, setStory] = useState('');
  const [amount, setAmount] = useState('');
  const [termMonths, setTermMonths] = useState(4);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (!reason.trim() || reason.trim().length < 3) {
      setError('Please enter a short purpose (at least 3 characters).');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 500) {
      setError('Minimum request amount is ₹500.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: CreateBorrowRequestPayload = {
        reason: reason.trim(),
        story: story.trim() || undefined,
        amount: parsedAmount,
        termMonths,
        interestRate: 4.5,
      };
      if (onSubmitPayload) {
        await onSubmitPayload(payload);
      } else {
        await CommunityService.createBorrowRequest(payload);
      }
      setDone(true);
      onSuccess?.();
    } catch (err: any) {
      setError(err?.message || 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-3xl border border-primary/20 bg-primary/5 p-6 text-center">
        <HandHeart className="mx-auto size-8 text-primary mb-2" />
        <h4 className="font-serif text-lg font-medium">Request Posted to Pool</h4>
        <p className="mt-1 text-xs text-muted-foreground">
          Your community circle can now review and back your request.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs text-muted-foreground font-medium">Purpose / Title *</label>
        <input
          type="text"
          placeholder="e.g. Camera lens for client project"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs text-muted-foreground font-medium">Amount Needed (₹) *</label>
          <div className="relative">
            <span className="absolute left-3.5 top-3 text-sm font-mono text-muted-foreground">₹</span>
            <input
              type="number"
              min={500}
              max={500000}
              placeholder="15000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="w-full rounded-2xl border border-border bg-background pl-8 pr-4 py-3 text-sm font-mono outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs text-muted-foreground font-medium">Repayment Term</label>
          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {[3, 4, 6, 12].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTermMonths(m)}
                className={`rounded-xl py-2.5 text-xs font-medium transition-colors ${
                  termMonths === m
                    ? 'bg-primary text-primary-foreground font-semibold'
                    : 'border border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs text-muted-foreground font-medium">Repayment Plan & Context</label>
        <textarea
          placeholder="Explain how these funds will help and when your cashflow covers repayments..."
          value={story}
          onChange={(e) => setStory(e.target.value)}
          rows={3}
          className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary resize-none"
        />
      </div>

      {error && <p className="text-xs font-medium text-destructive">{error}</p>}

      <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full px-5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-50"
        >
          <span>{submitting ? 'Submitting...' : 'Post Request'}</span>
          <ArrowRight className="size-4" />
        </button>
      </div>
    </form>
  );
}
