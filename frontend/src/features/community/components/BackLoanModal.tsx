'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { HandHeart, X, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/currency';
import { MemberAvatar } from './MemberAvatar';
import type { LendingRequestItem } from '../types';

interface BackLoanModalProps {
  request: LendingRequestItem | null;
  onClose: () => void;
  onConfirmBack: (requestId: string, amount: number) => Promise<LendingRequestItem | null>;
  submitting: boolean;
}

export function BackLoanModal({
  request,
  onClose,
  onConfirmBack,
  submitting,
}: BackLoanModalProps) {
  const [amount, setAmount] = useState<string>('1000');
  const [backedSuccess, setBackedSuccess] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (request) {
      const rem = Math.max(0, request.amount - request.funded);
      setAmount(String(Math.min(1000, rem || 1000)));
      setBackedSuccess(null);
      setError(null);
    }
  }, [request]);

  if (!request) return null;

  const remaining = Math.max(0, request.amount - request.funded);
  const parsed = Number(amount) || 0;
  const clamped = remaining > 0 ? Math.min(parsed, remaining) : parsed;
  const previewFunded = request.funded + Math.max(0, clamped);
  const previewPct =
    request.amount > 0 ? Math.min(100, Math.round((previewFunded / request.amount) * 100)) : 0;

  const presets = Array.from(
    new Set([500, 1000, 2500, remaining].filter((v) => v > 0 && v <= remaining))
  ).slice(0, 4);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!Number.isFinite(clamped) || clamped <= 0) {
      setError('Enter a valid contribution amount.');
      return;
    }
    try {
      await onConfirmBack(request.id, clamped);
      setBackedSuccess(clamped);
    } catch (err: any) {
      setError(err?.message || 'Unable to process contribution.');
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.94, y: 14, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.94, y: 14, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl"
        >
          {backedSuccess !== null ? (
            <div className="py-2 text-center">
              <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary">
                <CheckCircle2 className="size-7" />
              </div>
              <p className="font-serif text-2xl font-medium tracking-tight">
                You backed {request.name.split(' ')[0]} with {formatCurrency(backedSuccess)}.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
                Your contribution has been recorded in the trust pool and your reputation score increased by +4 points.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between border-b border-border pb-4">
                <div className="flex items-center gap-3">
                  <MemberAvatar name={request.name} src={request.avatar} size={42} />
                  <div>
                    <h3 className="font-serif text-lg font-medium">
                      Back {request.name.split(' ')[0]}
                    </h3>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <ShieldCheck className="size-3 text-primary" />
                      <span>
                        {request.reputationTitle} · {request.reputation}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-border/70 bg-background/60 p-4">
                <p className="text-sm font-medium text-foreground">{request.reason}</p>
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {formatCurrency(request.funded)} funded of {formatCurrency(request.amount)}
                  </span>
                  <span>{formatCurrency(remaining)} remaining</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${previewPct}%` }}
                  />
                </div>
              </div>

              <form onSubmit={handleConfirm} className="mt-4 space-y-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Choose Backing Amount (₹)
                  </label>
                  {presets.length > 0 && (
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {presets.map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setAmount(String(val))}
                          className={`rounded-xl py-2 text-xs font-mono font-semibold transition-colors ${
                            Number(amount) === val
                              ? 'bg-primary text-primary-foreground'
                              : 'border border-border bg-background text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {formatCurrency(val)}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="relative mt-2.5">
                    <span className="absolute left-3.5 top-3 text-sm font-mono text-muted-foreground">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={100}
                      max={remaining > 0 ? remaining : undefined}
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full rounded-2xl border border-border bg-background pl-8 pr-4 py-3 text-sm font-mono outline-none focus:border-primary"
                      required
                    />
                  </div>
                </div>

                {error && <p className="text-xs font-medium text-destructive">{error}</p>}

                <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full px-5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || clamped <= 0}
                    className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
                  >
                    <HandHeart className="size-4" />
                    <span>{submitting ? 'Confirming...' : `Back ${formatCurrency(clamped)}`}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
