'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Users, PlusCircle, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/currency';
import { MemberAvatar } from './MemberAvatar';
import type { SavingsCircle } from '../types';

interface CircleDetailModalProps {
  circle: SavingsCircle | null;
  onClose: () => void;
  onContribute: (circleId: string, amount: number, note?: string) => Promise<boolean>;
  onToggleJoin: (circleId: string) => Promise<boolean>;
  actionLoading: string | null;
}

export function CircleDetailModal({
  circle,
  onClose,
  onContribute,
  onToggleJoin,
  actionLoading,
}: CircleDetailModalProps) {
  const [amount, setAmount] = useState('2500');
  const [note, setNote] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!circle) return null;

  const pct = Math.min(100, Math.round(circle.progress || 0));
  const isContributing = actionLoading === `contrib_circle_${circle.id}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount);
    if (!Number.isFinite(val) || val <= 0) return;
    if (!(await onContribute(circle.id, val, note.trim() || undefined))) return;
    setSuccessMsg(`Added ${formatCurrency(val)} to ${circle.name}.`);
    setNote('');
    setTimeout(() => setSuccessMsg(null), 3500);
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
          initial={{ scale: 0.95, y: 12, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.95, y: 12, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-border px-6 py-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                  {circle.category}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Users className="size-3.5" /> {circle.memberCount} members
                </span>
              </div>
              <h3 className="mt-1.5 font-serif text-xl font-medium text-foreground">
                {circle.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-muted-foreground hover:bg-secondary"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <p className="text-sm text-muted-foreground leading-relaxed">{circle.description}</p>

            {/* Shared Goal Progress */}
            <div className="rounded-2xl border border-border bg-background/60 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Shared Goal
                  </p>
                  <p className="text-sm font-medium text-foreground">{circle.sharedGoal}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleJoin(circle.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    circle.isJoined
                      ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'bg-secondary text-secondary-foreground'
                  }`}
                >
                  {circle.isJoined ? 'Joined' : 'Join Circle'}
                </button>
              </div>
              <div className="mt-3 flex items-baseline justify-between text-sm">
                <span className="font-mono font-bold tabular-nums text-foreground">
                  {formatCurrency(circle.totalContributions)}
                </span>
                <span className="text-xs text-muted-foreground font-mono">
                  of {formatCurrency(circle.targetAmount)} ({pct}%)
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {/* Contribute Form */}
            <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-background/40 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Contribute to Circle Pool
              </p>
              <div className="grid grid-cols-4 gap-2">
                {[1000, 2500, 5000, 10000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAmount(String(v))}
                    className={`rounded-xl py-1.5 text-xs font-mono font-semibold transition-colors ${
                      Number(amount) === v
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {formatCurrency(v)}
                  </button>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3.5 top-2.5 text-sm font-mono text-muted-foreground">
                    ₹
                  </span>
                  <input
                    type="number"
                    min={100}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-xl border border-border bg-card pl-8 pr-3 py-2 text-sm font-mono outline-none focus:border-primary"
                    required
                  />
                </div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note..."
                  className="flex-1 rounded-xl border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={isContributing}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
                >
                  <PlusCircle className="size-3.5" />
                  <span>{isContributing ? 'Adding...' : 'Contribute'}</span>
                </button>
              </div>
              {successMsg && (
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="size-3.5" />
                  <span>{successMsg}</span>
                </div>
              )}
            </form>

            {/* Recent Contributions */}
            <div>
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Recent Activity
              </p>
              {!circle.contributions || circle.contributions.length === 0 ? (
                <p className="text-xs text-muted-foreground">No contributions recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {circle.contributions.slice(0, 6).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl border border-border/60 bg-background/50 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar name={item.contributorName} size={28} />
                        <div>
                          <p className="font-medium text-foreground">{item.contributorName}</p>
                          <p className="text-[11px] text-muted-foreground">{item.note || 'Pool pledge'}</p>
                        </div>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-primary">
                        +{formatCurrency(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
