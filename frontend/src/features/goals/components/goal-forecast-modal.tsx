'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, TrendingUp, Clock, ArrowRight, CheckCircle2 } from 'lucide-react';
import { errorMessage } from '@/services/api';
import { formatCurrency } from '@/lib/utils/currency';
import type { Goal } from '../types';

interface GoalForecastModalProps {
  goal: Goal | null;
  onClose: () => void;
  onApplyPace: (goalId: string, newMonthlyPace: number) => Promise<void>;
}

export function GoalForecastModal({ goal, onClose, onApplyPace }: GoalForecastModalProps) {
  const [boostAmount, setBoostAmount] = useState<number>(2000);
  const [saving, setSaving] = useState<boolean>(false);
  const [applied, setApplied] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!goal) return null;

  const currentMonthly = goal.monthly || 2000;
  const newMonthly = currentMonthly + boostAmount;
  const remaining = Math.max(0, goal.target - goal.saved);

  const currentEta = currentMonthly > 0 ? Math.ceil(remaining / currentMonthly) : 12;
  const newEta = newMonthly > 0 ? Math.ceil(remaining / newMonthly) : 1;
  const monthsSaved = Math.max(0, currentEta - newEta);

  const currentDate = new Date(Date.now() + currentEta * 30 * 86400000);
  const newDate = new Date(Date.now() + newEta * 30 * 86400000);

  const currentMonthYear = currentDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const newMonthYear = newDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  const handleApply = async () => {
    setSaving(true);
    setError(null);
    try {
      await onApplyPace(goal.id, newMonthly);
      setApplied(true);
      setTimeout(() => {
        setApplied(false);
        onClose();
      }, 1200);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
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
          className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 md:p-8 shadow-2xl text-card-foreground dark:border-white/10 dark:bg-slate-900"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border pb-4 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
                <TrendingUp className="size-5" />
              </div>
              <div>
                <h3 className="font-serif text-xl font-semibold text-foreground dark:text-white">
                  Goal Forecasting
                </h3>
                <p className="text-xs text-muted-foreground dark:text-slate-400">
                  Simulate pace changes and see your new finish line.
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

          {/* Goal Preview */}
          <div className="mt-5 rounded-2xl border border-border/70 bg-muted/30 p-4 dark:border-white/10 dark:bg-white/[0.02]">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-slate-400">
              Selected Goal
            </p>
            <div className="mt-1 flex items-center justify-between">
              <h4 className="font-serif text-lg font-semibold text-foreground dark:text-white">
                {goal.title}
              </h4>
              <span className="font-mono text-sm font-semibold text-teal-600 dark:text-teal-400">
                {formatCurrency(goal.saved)} / {formatCurrency(goal.target)}
              </span>
            </div>
          </div>

          {/* Boost Options */}
          <div className="mt-5">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-slate-400">
              Increase monthly savings by
            </label>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {[500, 1000, 2500, 5000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setBoostAmount(amt)}
                  className={`rounded-2xl border py-2.5 text-xs font-mono font-bold transition ${
                    boostAmount === amt
                      ? 'border-teal-500 bg-teal-500/15 text-teal-700 shadow-sm dark:border-teal-400 dark:bg-teal-500/25 dark:text-teal-300'
                      : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400'
                  }`}
                >
                  +{formatCurrency(amt)}
                </button>
              ))}
            </div>
          </div>

          {/* Comparison Cards */}
          <div className="mt-6 grid grid-cols-2 gap-3">
            {/* Current Pace */}
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-4 dark:border-white/5 dark:bg-white/[0.02]">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground dark:text-slate-400">
                <Clock className="size-3.5" />
                <span>Current Pace</span>
              </div>
              <p className="mt-2 font-mono text-xl font-bold text-foreground dark:text-white">
                {formatCurrency(currentMonthly)}<span className="text-xs font-normal text-muted-foreground">/mo</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground dark:text-slate-400">
                Finish in <strong className="text-foreground dark:text-slate-200">{currentEta} months</strong> ({currentMonthYear})
              </p>
            </div>

            {/* Accelerated Pace */}
            <div className="rounded-2xl border border-teal-500/30 bg-teal-500/10 p-4 dark:border-teal-400/30 dark:bg-teal-500/15">
              <div className="flex items-center gap-1.5 text-xs text-teal-600 dark:text-teal-400 font-semibold">
                <TrendingUp className="size-3.5" />
                <span>Accelerated Pace</span>
              </div>
              <p className="mt-2 font-mono text-xl font-bold text-teal-600 dark:text-teal-300">
                {formatCurrency(newMonthly)}<span className="text-xs font-normal text-teal-600/80 dark:text-teal-400/80">/mo</span>
              </p>
              <p className="mt-1 text-xs text-teal-700 dark:text-teal-200">
                Finish in <strong className="text-foreground dark:text-white">{newEta} months</strong> ({newMonthYear})
              </p>
            </div>
          </div>

          {/* Impact Banner */}
          <div className="mt-5 rounded-2xl bg-gradient-to-r from-teal-500/15 to-emerald-500/15 p-4 border border-teal-500/20 text-center">
            <p className="text-sm font-medium text-foreground dark:text-white">
              By adding <span className="font-bold text-teal-600 dark:text-teal-300">{formatCurrency(boostAmount)}/month</span>, you reach this goal{' '}
              <strong className="text-teal-600 dark:text-teal-300 underline">{monthsSaved} months earlier</strong> ({newMonthYear} instead of {currentMonthYear}).
            </p>
          </div>

          {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

          {/* Action Buttons */}
          <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-border dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground dark:hover:bg-white/10 dark:hover:text-white transition"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={saving || applied}
              className="inline-flex items-center gap-2 rounded-full bg-teal-500 hover:bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md hover:shadow-lg transition disabled:opacity-50"
            >
              {applied ? (
                <>
                  <CheckCircle2 className="size-4" />
                  <span>Pace Applied!</span>
                </>
              ) : saving ? (
                <span>Updating Pace...</span>
              ) : (
                <>
                  <span>Apply New Pace ({formatCurrency(newMonthly)}/mo)</span>
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
