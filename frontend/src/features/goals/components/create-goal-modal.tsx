'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Target, Briefcase, Shield, Compass, Laptop, Home, Car, GraduationCap, Heart } from 'lucide-react';
import { errorMessage } from '@/services/api';
import type { CreateGoalPayload } from '../types';

const CATEGORIES = [
  { id: 'Travel', label: 'Travel & Trips', icon: Compass },
  { id: 'Emergency', label: 'Safety & Buffer', icon: Shield },
  { id: 'Tech', label: 'Tech & Gadgets', icon: Laptop },
  { id: 'Living', label: 'Home & Living', icon: Home },
  { id: 'Vehicle', label: 'Vehicle & Mobility', icon: Car },
  { id: 'Education', label: 'Education & Career', icon: GraduationCap },
  { id: 'Passion', label: 'Business & Projects', icon: Briefcase },
  { id: 'Milestone', label: 'Celebration & Family', icon: Heart },
];

const PRESETS = [
  { title: 'Japan Cherry Blossom Trip', category: 'Travel', target: 200000, monthly: 15000, image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800&auto=format&fit=crop&q=80' },
  { title: '6-Month Emergency Runway', category: 'Emergency', target: 300000, monthly: 25000, image: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=800&auto=format&fit=crop&q=80' },
  { title: 'M3 Studio Workstation', category: 'Tech', target: 180000, monthly: 20000, image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&auto=format&fit=crop&q=80' },
  { title: 'Apartment Deposit Fund', category: 'Living', target: 250000, monthly: 20000, image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&auto=format&fit=crop&q=80' },
];

/** What is still to be saved, spread evenly over the months chosen. */
const suggestedPace = (target: string, saved: string, months: number) => {
  const remaining = (parseFloat(target) || 0) - (parseFloat(saved) || 0);
  return remaining > 0 && months > 0 ? Math.ceil(remaining / months).toString() : null;
};

interface CreateGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateGoalPayload) => Promise<unknown>;
}

export function CreateGoalModal({ isOpen, onClose, onSubmit }: CreateGoalModalProps) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [initialSaved, setInitialSaved] = useState('');
  const [monthly, setMonthly] = useState('');
  const [category, setCategory] = useState('Travel');
  const [targetMonths, setTargetMonths] = useState(12);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (preset: typeof PRESETS[0]) => {
    setTitle(preset.title);
    setCategory(preset.category);
    setTarget(preset.target.toString());
    setMonthly(preset.monthly.toString());
    setTargetMonths(Math.ceil(preset.target / preset.monthly));
  };

  const handleTargetChange = (val: string) => {
    setTarget(val);
    const pace = suggestedPace(val, initialSaved, targetMonths);
    if (pace) setMonthly(pace);
  };

  const handleSavedChange = (val: string) => {
    setInitialSaved(val);
    const pace = suggestedPace(target, val, targetMonths);
    if (pace) setMonthly(pace);
  };

  const handleMonthsChange = (months: number) => {
    setTargetMonths(months);
    const pace = suggestedPace(target, initialSaved, months);
    if (pace) setMonthly(pace);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetAmt = parseFloat(target) || 50000;
    const savedAmt = parseFloat(initialSaved) || 0;
    const monthlyAmt = parseFloat(monthly) || Math.max(500, Math.ceil((targetAmt - savedAmt) / targetMonths));

    const deadline = new Date(Date.now() + targetMonths * 30 * 86400000).toISOString();
    const monthYear = new Date(deadline).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        title: title || 'New Savings Goal',
        target: targetAmt,
        saved: savedAmt,
        targetAmount: targetAmt,
        currentAmount: savedAmt,
        category,
        monthly: monthlyAmt,
        monthlyPace: monthlyAmt,
        deadline,
        tone: `Targeting ${monthYear}`,
      });

      // Reset
      setTitle('');
      setTarget('');
      setInitialSaved('');
      setMonthly('');
      setCategory('Travel');
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 15 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-card p-6 md:p-8 shadow-2xl text-card-foreground dark:border-white/10 dark:bg-slate-900"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border pb-5 dark:border-white/10">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
                  <Target className="size-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-semibold text-foreground dark:text-white">
                    Create a new goal
                  </h3>
                  <p className="text-xs text-muted-foreground dark:text-slate-400">
                    Set your target amount and timeline to calculate your monthly savings pace.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground dark:hover:bg-white/10 dark:hover:text-white transition"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Quick Inspiration Presets */}
            <div className="mt-5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-slate-400">
                Templates
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-muted/40 px-3 py-1 text-xs font-medium text-foreground/80 hover:border-teal-500/40 hover:bg-teal-500/10 hover:text-teal-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-teal-300 transition"
                  >
                    <span>{p.title}</span>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {/* Goal Title */}
              <div>
                <label className="text-xs font-medium text-muted-foreground dark:text-slate-300">
                  What are you saving for? *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Kyoto Cherry Blossom Trip, Emergency Pot"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:border-teal-500 dark:border-white/10 dark:bg-slate-800/80 dark:text-white transition"
                  required
                />
              </div>

              {/* Category Selection */}
              <div>
                <label className="text-xs font-medium text-muted-foreground dark:text-slate-300">
                  Category
                </label>
                <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CATEGORIES.map((cat) => {
                    const isSelected = category === cat.id;
                    const Icon = cat.icon;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs text-left transition ${
                          isSelected
                            ? 'border-teal-500/50 bg-teal-500/15 text-teal-600 font-semibold dark:border-teal-400 dark:bg-teal-500/20 dark:text-teal-300'
                            : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40 dark:border-white/5 dark:bg-white/[0.02] dark:text-slate-400 dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <Icon className="size-3.5 shrink-0" />
                        <span className="truncate">{cat.id}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Target Amount & Initial Savings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground dark:text-slate-300">
                    Target Amount (₹) *
                  </label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-3.5 top-3 text-sm text-muted-foreground font-mono">₹</span>
                    <input
                      type="number"
                      placeholder="150000"
                      value={target}
                      onChange={(e) => handleTargetChange(e.target.value)}
                      className="w-full rounded-2xl border border-border bg-background pl-8 pr-4 py-3 text-sm font-mono text-foreground outline-none focus:border-teal-500 dark:border-white/10 dark:bg-slate-800/80 dark:text-white transition"
                      required
                      min={1000}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground dark:text-slate-300">
                    Already Saved (Optional)
                  </label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-3.5 top-3 text-sm text-muted-foreground font-mono">₹</span>
                    <input
                      type="number"
                      placeholder="0"
                      value={initialSaved}
                      onChange={(e) => handleSavedChange(e.target.value)}
                      className="w-full rounded-2xl border border-border bg-background pl-8 pr-4 py-3 text-sm font-mono text-foreground outline-none focus:border-teal-500 dark:border-white/10 dark:bg-slate-800/80 dark:text-white transition"
                      min={0}
                    />
                  </div>
                </div>
              </div>

              {/* Timeframe Slider / Pills */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-muted-foreground dark:text-slate-300">
                    Target Timeframe
                  </label>
                  <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                    {targetMonths} months
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  {[6, 9, 12, 18, 24].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleMonthsChange(m)}
                      className={`flex-1 rounded-xl py-1.5 text-xs font-medium transition ${
                        targetMonths === m
                          ? 'bg-teal-500 text-white dark:bg-teal-600 font-semibold'
                          : 'bg-muted/40 text-muted-foreground hover:bg-muted dark:bg-white/[0.04] dark:text-slate-400'
                      }`}
                    >
                      {m} mo
                    </button>
                  ))}
                </div>
              </div>

              {/* Monthly Contribution Suggestion */}
              <div>
                <label className="text-xs font-medium text-muted-foreground dark:text-slate-300">
                  Monthly Savings Contribution (₹)
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3.5 top-3 text-sm text-muted-foreground font-mono">₹</span>
                  <input
                    type="number"
                    placeholder="12500"
                    value={monthly}
                    onChange={(e) => setMonthly(e.target.value)}
                    className="w-full rounded-2xl border border-border bg-background pl-8 pr-4 py-3 text-sm font-mono text-foreground outline-none focus:border-teal-500 dark:border-white/10 dark:bg-slate-800/80 dark:text-white transition"
                  />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground dark:text-slate-400">
                  Saving ₹{monthly || '0'} per month reaches this goal in ~{targetMonths} months.
                </p>
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}

              {/* Actions */}
              <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-border dark:border-white/10">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full px-5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground dark:hover:bg-white/10 dark:hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-teal-500 hover:bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md hover:shadow-lg transition disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Goal'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
