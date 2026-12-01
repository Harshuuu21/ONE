'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  Plus,
  TrendingUp,
  Target,
  Clock,
  Trash2,
  RefreshCw,
  Sliders,
  CheckCircle,
} from 'lucide-react';
import { SceneHeader } from '@/components/common/scene-header';
import { formatCurrency } from '@/lib/utils/currency';
import { useGoals } from '../hooks/useGoals';
import { CreateGoalModal } from './create-goal-modal';
import { GoalForecastModal } from './goal-forecast-modal';
import type { Goal } from '../types';

function GoalCard({
  goal,
  onContribute,
  onForecast,
  onDelete,
  isContributing,
}: {
  goal: Goal;
  onContribute: (g: Goal) => void;
  onForecast: (g: Goal) => void;
  onDelete: (id: string) => void;
  isContributing: boolean;
}) {
  const pct = goal.target > 0 ? Math.min(100, Math.round((goal.saved / goal.target) * 100)) : 0;
  const isCompleted = goal.isCompleted || pct >= 100;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card shadow-sm hover:shadow-md transition-all duration-300 dark:border-white/10 dark:bg-slate-900/70"
    >
      {/* Hero Image Container */}
      <div className="relative h-44 w-full overflow-hidden">
        <Image
          src={goal.image || 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=800&auto=format&fit=crop&q=80'}
          alt={goal.title}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
        {/* Soft Ambient Gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/40 to-transparent dark:from-slate-900 dark:via-slate-900/40" />

        {/* Category Pill & Quick Delete */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
          <span className="rounded-full border border-border/40 bg-background/90 dark:bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-foreground/90 dark:text-slate-200 backdrop-blur-sm shadow-xs">
            {goal.category || 'Savings'}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(goal.id);
            }}
            className="rounded-full bg-background/80 dark:bg-slate-900/80 p-1.5 text-muted-foreground opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-destructive hover:text-destructive-foreground backdrop-blur-md transition-all"
            title="Delete goal"
            aria-label="Delete goal"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>

        {/* Goal Title & Tone */}
        <div className="absolute bottom-3 left-4 right-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold tracking-tight text-foreground dark:text-white truncate">
              {goal.title}
            </h3>
            {isCompleted && (
              <span className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                <CheckCircle className="size-3" />
                Done
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground dark:text-slate-300 truncate">
            {goal.tone}
          </p>
        </div>
      </div>

      {/* Goal Details & Progress Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Target / Saved */}
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold tracking-tight text-foreground dark:text-white">
              {formatCurrency(goal.saved)}
            </span>
            <span className="text-xs text-muted-foreground dark:text-slate-400">
              of <strong className="font-mono text-foreground/85 dark:text-slate-200">{formatCurrency(goal.target)}</strong>
            </span>
          </div>

          {/* Progress Bar */}
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-secondary dark:bg-white/10">
            <motion.div
              className={`h-full rounded-full ${isCompleted ? 'bg-emerald-500' : 'bg-teal-500 dark:bg-teal-400'}`}
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
          </div>

          {/* Timeline & Status */}
          <div className="mt-2.5 flex items-center justify-between text-xs text-muted-foreground dark:text-slate-400">
            <span className="font-semibold text-foreground/85 dark:text-slate-300">{pct}% achieved</span>
            <span className="flex items-center gap-1">
              <Clock className="size-3" />
              {isCompleted ? 'Goal fully funded' : `~${goal.etaMonths} months left`}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-border/70 dark:border-white/5">
          <button
            type="button"
            onClick={() => onForecast(goal)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted hover:border-border dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08] transition"
            title="Simulate savings pace"
          >
            <Sliders className="size-3" />
            <span>Forecast</span>
          </button>

          <button
            type="button"
            onClick={() => onContribute(goal)}
            disabled={isContributing || isCompleted}
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-500 hover:bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:shadow transition disabled:opacity-50"
          >
            {isContributing ? (
              <span>Adding...</span>
            ) : isCompleted ? (
              <span>Completed</span>
            ) : (
              <span>Add {formatCurrency(goal.monthly)}</span>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export function GoalsScene() {
  const {
    filteredGoals,
    categories,
    categoryFilter,
    setCategoryFilter,
    loading,
    error,
    actionLoading,
    metrics,
    fetchGoals,
    handleCreateGoal,
    handleContribute,
    handleUpdateGoal,
    handleDeleteGoal,
    handleRegenerate,
    isCreateModalOpen,
    setIsCreateModalOpen,
    forecastModalGoal,
    setForecastModalGoal,
    celebrateGoal,
    setCelebrateGoal,
  } = useGoals();

  return (
    <div className="space-y-6">
      {/* Scene Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <SceneHeader
          eyebrow="Life goals"
          title="Save with clarity and purpose."
          subtitle="Track every milestone with automated pacing and clear completion timelines."
        />

        {/* Top Control Buttons */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => handleRegenerate()}
            disabled={actionLoading === 'regenerating'}
            className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3.5 py-2 text-xs font-medium text-teal-600 dark:text-teal-400 hover:bg-teal-500/20 transition disabled:opacity-50"
            title="Shuffle/Regenerate demo goals (each user gets unique goals)"
          >
            <RefreshCw className={`size-3.5 ${actionLoading === 'regenerating' ? 'animate-spin' : ''}`} />
            <span>Shuffle Goals</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-500 hover:bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:shadow transition"
          >
            <Plus className="size-4" />
            <span>New Goal</span>
          </button>
        </div>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 rounded-3xl border border-border bg-card p-5 shadow-xs dark:border-white/10 dark:bg-slate-900/60">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-slate-400">
            Total Target
          </p>
          <p className="mt-1 font-mono text-xl md:text-2xl font-bold text-foreground dark:text-white">
            {formatCurrency(metrics.totalTarget)}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-slate-400">
            Total Saved
          </p>
          <p className="mt-1 font-mono text-xl md:text-2xl font-bold text-teal-600 dark:text-teal-400">
            {formatCurrency(metrics.totalSaved)}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-slate-400">
            Overall Progress
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xl md:text-2xl font-bold text-foreground dark:text-white">
              {metrics.overallProgress}%
            </span>
            <span className="text-xs text-muted-foreground dark:text-slate-400">
              ({metrics.count} goals)
            </span>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-slate-400">
            Monthly Pacing
          </p>
          <p className="mt-1 font-mono text-xl md:text-2xl font-bold text-foreground dark:text-white">
            {formatCurrency(metrics.totalMonthly)}<span className="text-xs font-normal text-muted-foreground">/mo</span>
          </p>
        </div>
      </div>

      {/* Category Filter Pills */}
      {categories.length > 2 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => {
            const isSelected = categoryFilter.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  isSelected
                    ? 'bg-teal-500 text-white dark:bg-teal-600 font-semibold shadow-xs'
                    : 'border border-border/80 bg-muted/40 text-muted-foreground hover:bg-muted dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300'
                }`}
              >
                {cat === 'ALL' ? 'All Life Goals' : cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-600 dark:text-red-400 flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => fetchGoals()}
            className="font-semibold underline ml-3"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Goals Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-72 rounded-3xl border border-border bg-card p-5 animate-pulse dark:border-white/5 dark:bg-slate-900/40"
            />
          ))}
        </div>
      ) : filteredGoals.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/40 p-12 text-center dark:border-white/10 dark:bg-slate-900/30">
          <div className="flex size-14 items-center justify-center rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400">
            <Target className="size-7" />
          </div>
          <h3 className="mt-4 font-serif text-xl font-semibold text-foreground dark:text-white">
            No goals found in this view
          </h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground dark:text-slate-400">
            {categoryFilter !== 'ALL'
              ? `You don't have any goals under ${categoryFilter} yet.`
              : 'Set a target, timeline, and monthly pace to create your first goal.'}
          </p>
          <div className="mt-5 flex items-center gap-3">
            {categoryFilter !== 'ALL' ? (
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className="rounded-full border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-muted dark:border-white/10 dark:text-white"
              >
                View all goals
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="rounded-full bg-teal-500 hover:bg-teal-600 px-5 py-2 text-xs font-semibold text-white shadow transition"
              >
                Create your first goal
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredGoals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              onContribute={(goal) => handleContribute(goal)}
              onForecast={(goal) => setForecastModalGoal(goal)}
              onDelete={(id) => handleDeleteGoal(id)}
              isContributing={actionLoading === g.id}
            />
          ))}

          {/* Quick Action Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Create Goal Action Card */}
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="flex min-h-[9rem] flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border bg-card/40 p-5 text-muted-foreground transition hover:border-teal-500/50 hover:bg-teal-500/5 hover:text-foreground dark:border-white/10 dark:bg-slate-900/40 dark:hover:border-teal-400/50 dark:hover:text-white"
            >
              <div className="flex size-10 items-center justify-center rounded-full bg-muted dark:bg-white/[0.04]">
                <Plus className="size-5 text-teal-600 dark:text-teal-400" />
              </div>
              <span className="font-serif text-base font-semibold text-foreground dark:text-white">
                Create a new goal
              </span>
              <span className="text-xs text-muted-foreground dark:text-slate-400">
                Set your target, timeline & monthly pace
              </span>
            </button>

            {/* AI Goal Forecasting Card */}
            <button
              type="button"
              onClick={() => {
                const targetGoal = filteredGoals[0] || null;
                if (targetGoal) setForecastModalGoal(targetGoal);
              }}
              className="flex min-h-[9rem] flex-col items-center justify-center gap-2 rounded-3xl border border-teal-500/20 bg-teal-500/10 p-5 text-teal-800 dark:bg-teal-500/15 dark:text-teal-200 transition hover:border-teal-500/40 hover:bg-teal-500/20"
            >
              <div className="flex items-center gap-2 font-semibold">
                <TrendingUp className="size-4 text-teal-600 dark:text-teal-400" />
                <span className="font-serif text-base">Goal Forecasting</span>
              </div>
              <span className="text-xs text-center text-teal-700/80 dark:text-teal-300/80 max-w-xs">
                Adjust your monthly savings pace and see when you'll reach your target.
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Celebration Wow Moment Overlay */}
      <AnimatePresence>
        {celebrateGoal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6 backdrop-blur-md"
            onClick={() => setCelebrateGoal(null)}
          >
            <motion.div
              initial={{ scale: 0.85, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-border bg-card p-8 text-center shadow-2xl dark:border-white/15 dark:bg-slate-900"
            >
              {/* Confetti particles */}
              {Array.from({ length: 8 }).map((_, i) => (
                <motion.span
                  key={i}
                  className="absolute left-1/2 top-1/3 size-1.5 rounded-full"
                  style={{ backgroundColor: i % 2 ? '#14B8A6' : '#F59E0B', opacity: 0.7 }}
                  initial={{ opacity: 0.7, x: 0, y: 0, scale: 1 }}
                  animate={{
                    opacity: 0,
                    x: (Math.random() - 0.5) * 200,
                    y: (Math.random() - 0.5) * 160,
                    scale: 0,
                  }}
                  transition={{ duration: 0.9, delay: 0.1, ease: 'easeOut' }}
                />
              ))}

              <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-teal-500/20 text-teal-600 dark:text-teal-400">
                <CheckCircle className="size-7" />
              </div>

              <p className="font-mono text-2xl font-bold tracking-tight text-foreground dark:text-white">
                +{formatCurrency(celebrateGoal.amount)} added
              </p>

              <h4 className="mt-1 font-serif text-lg font-semibold text-foreground dark:text-white">
                {celebrateGoal.goal.title}
              </h4>

              <p className="mt-2 text-sm leading-relaxed text-muted-foreground dark:text-slate-300">
                On pace toward your target. Now at{' '}
                <strong className="text-teal-600 dark:text-teal-400">
                  {formatCurrency(celebrateGoal.goal.saved)}
                </strong>{' '}
                of {formatCurrency(celebrateGoal.goal.target)}.
              </p>

              <button
                type="button"
                onClick={() => setCelebrateGoal(null)}
                className="mt-6 w-full rounded-full bg-teal-500 hover:bg-teal-600 py-3 font-semibold text-white shadow-md transition-transform hover:scale-[1.02] active:scale-95"
              >
                Keep Going
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <CreateGoalModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateGoal}
      />

      <GoalForecastModal
        goal={forecastModalGoal}
        onClose={() => setForecastModalGoal(null)}
        onApplyPace={async (goalId, newPace) => {
          await handleUpdateGoal(goalId, {
            monthly: newPace,
            monthlyPace: newPace,
          });
        }}
      />
    </div>
  );
}
export default GoalsScene;
