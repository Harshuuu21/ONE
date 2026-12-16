'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Users } from 'lucide-react';
import type { CreateCirclePayload } from '../types';

const CIRCLE_CATEGORIES = ['Wealth Building', 'Travel', 'Emergency', 'Business', 'Education'];

interface CreateCircleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateCirclePayload) => Promise<void>;
  submitting: boolean;
}

export function CreateCircleModal({
  isOpen,
  onClose,
  onSubmit,
  submitting,
}: CreateCircleModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Wealth Building');
  const [sharedGoal, setSharedGoal] = useState('');
  const [targetAmount, setTargetAmount] = useState('250000');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedTarget = Number(targetAmount);
    if (name.trim().length < 3 || sharedGoal.trim().length < 3) {
      setError('Please enter a circle name and shared goal.');
      return;
    }
    if (!Number.isFinite(parsedTarget) || parsedTarget < 5000) {
      setError('Minimum target pool is ₹5,000.');
      return;
    }

    try {
      await onSubmit({
        name: name.trim(),
        category,
        sharedGoal: sharedGoal.trim(),
        targetAmount: parsedTarget,
        description:
          description.trim() ||
          `Collaborative ${category.toLowerCase()} circle working toward ${sharedGoal.trim()}.`,
      });
      setName('');
      setSharedGoal('');
      setDescription('');
      setTargetAmount('250000');
    } catch (err: any) {
      setError(err?.message || 'Unable to create savings circle.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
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
            className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Users className="size-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-medium">Start a Savings Circle</h3>
                  <p className="text-xs text-muted-foreground">
                    Pool contributions with peers around a clear shared milestone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-muted-foreground hover:bg-secondary"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Circle Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Mumbai Builders Reserve"
                  className="mt-1.5 w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Category</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CIRCLE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        category === cat
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border bg-background text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Shared Goal *</label>
                  <input
                    type="text"
                    value={sharedGoal}
                    onChange={(e) => setSharedGoal(e.target.value)}
                    placeholder="e.g. 6-Month Liquid Pool"
                    className="mt-1.5 w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Pool Target (₹) *</label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-3.5 top-3 text-sm font-mono text-muted-foreground">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={5000}
                      value={targetAmount}
                      onChange={(e) => setTargetAmount(e.target.value)}
                      className="w-full rounded-2xl border border-border bg-background pl-8 pr-4 py-3 text-sm font-mono outline-none focus:border-primary"
                      required
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What brings this circle together and how often do members contribute?"
                  className="mt-1.5 w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary resize-none"
                />
              </div>

              {error && <p className="text-xs font-medium text-destructive">{error}</p>}

              <div className="flex justify-end gap-3 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full px-5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-primary px-6 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Circle'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
