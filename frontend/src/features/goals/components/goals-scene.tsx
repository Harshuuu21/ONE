'use client';

import { useState } from 'react';
import { CheckCircle2, Plus, Sliders, Trash2 } from 'lucide-react';
import { PlanTabs } from '@/components/common/plan-tabs';
import { SceneHeader } from '@/components/common/scene-header';
import { chip, CHIP_ROW, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { Sheet } from '@/components/ui/sheet';
import { currency } from '@/lib/utils/currency';
import { useGoals } from '../hooks/useGoals';
import type { Goal } from '../types';
import { CreateGoalModal } from './create-goal-modal';
import { GoalForecastModal } from './goal-forecast-modal';

const percentOf = (goal: Goal) => (goal.target > 0 ? Math.min(100, Math.round((goal.saved / goal.target) * 100)) : 0);

function GoalCard({
  goal,
  busy,
  onAdd,
  onForecast,
  onDelete,
}: {
  goal: Goal;
  busy: boolean;
  onAdd: () => void;
  onForecast: () => void;
  onDelete: () => void;
}) {
  const percent = percentOf(goal);
  const isDone = goal.isCompleted || percent >= 100;
  return (
    <article className="flex flex-col rounded-3xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {[goal.category || 'Savings', goal.isDemo && 'Demo'].filter(Boolean).join(' · ')}
          </p>
          <h2 className="mt-0.5 text-lg font-semibold leading-snug">{goal.title}</h2>
        </div>
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          aria-label={`Delete ${goal.title}`}
          className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        <span className="font-serif text-2xl font-medium tabular-nums text-foreground">{currency(goal.saved)}</span> of{' '}
        {currency(goal.target)}
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {isDone
          ? 'All saved'
          : `${percent}% saved · about ${goal.etaMonths} ${goal.etaMonths === 1 ? 'month' : 'months'} left at ${currency(goal.monthly)} a month`}
      </p>

      <div className="mt-auto flex gap-2 pt-4">
        {isDone ? (
          <p className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary">
            <CheckCircle2 className="size-5" /> You did it
          </p>
        ) : (
          <>
            <button type="button" onClick={onAdd} disabled={busy} className={`${PRIMARY_BUTTON} flex-1`}>
              {busy ? 'Saving...' : `Add ${currency(Math.min(goal.monthly, goal.target - goal.saved))}`}
            </button>
            <button type="button" onClick={onForecast} className={SECONDARY_BUTTON}>
              <Sliders className="size-4" /> Pace
            </button>
          </>
        )}
      </div>
    </article>
  );
}

export function GoalsScene() {
  const goals = useGoals();
  const { filteredGoals, categories, categoryFilter, setCategoryFilter, metrics, celebrateGoal, error, loading } = goals;
  const [removing, setRemoving] = useState<Goal | null>(null);

  return (
    <div className="space-y-4">
      <PlanTabs />
      <SceneHeader
        title="Goals"
        subtitle="What you are saving for, and when you will get there."
        action={
          <button type="button" onClick={() => goals.setIsCreateModalOpen(true)} className={PRIMARY_BUTTON}>
            <Plus className="size-4" /> New
          </button>
        }
      />

      {metrics.count > 0 && (
        <dl className="grid grid-cols-3 divide-x divide-border rounded-3xl border border-border bg-card py-4 text-center">
          {[
            ['Saved', currency(metrics.totalSaved)],
            ['Target', currency(metrics.totalTarget)],
            ['Each month', currency(metrics.totalMonthly)],
          ].map(([label, value]) => (
            <div key={label} className="px-2">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums sm:text-lg">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {categories.length > 2 && (
        <div className={CHIP_ROW}>
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setCategoryFilter(category)}
              className={chip(categoryFilter === category)}
            >
              {category === 'ALL' ? 'All' : category}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="text-sm text-destructive">
          {error}{' '}
          <button type="button" onClick={() => goals.fetchGoals()} className="font-semibold underline">
            Try again
          </button>
        </p>
      )}

      {loading && metrics.count === 0 ? (
        <div className="h-56 animate-pulse rounded-3xl border border-border bg-card" />
      ) : metrics.count === 0 ? (
        <div className="rounded-3xl border border-dashed border-border p-10 text-center">
          <p className="font-medium">No goals yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Pick something you want and how much it costs. ONE works out what to put aside each month.
          </p>
          <button type="button" onClick={() => goals.setIsCreateModalOpen(true)} className={`${PRIMARY_BUTTON} mt-5`}>
            Set your first goal
          </button>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredGoals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              busy={goals.actionLoading === goal.id}
              onAdd={() => goals.handleContribute(goal)}
              onForecast={() => goals.setForecastModalGoal(goal)}
              onDelete={() => setRemoving(goal)}
            />
          ))}
        </div>
      )}
      {metrics.count > 0 && (
        <p className="px-1 text-xs text-muted-foreground">
          ONE keeps count of what you put aside. The money stays in your own bank account.
        </p>
      )}

      <Sheet
        isOpen={celebrateGoal !== null}
        onClose={() => goals.setCelebrateGoal(null)}
        title={celebrateGoal ? `${currency(celebrateGoal.amount)} added` : ''}
      >
        {celebrateGoal && (
          <div className="space-y-5">
            <p className="text-sm text-muted-foreground">
              {celebrateGoal.goal.title} now has {currency(celebrateGoal.goal.saved)} of {currency(celebrateGoal.goal.target)}.
              That is {percentOf(celebrateGoal.goal)}%.
            </p>
            <button type="button" onClick={() => goals.setCelebrateGoal(null)} className={`${PRIMARY_BUTTON} w-full`}>
              Done
            </button>
          </div>
        )}
      </Sheet>

      <Sheet isOpen={removing !== null} onClose={() => setRemoving(null)} title={`Delete ${removing?.title ?? ''}?`}>
        <p className="text-sm text-muted-foreground">
          The goal and its progress are removed. Your money is not affected.
        </p>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => setRemoving(null)} className={`${SECONDARY_BUTTON} flex-1`}>
            Keep it
          </button>
          <button
            type="button"
            onClick={() => {
              if (removing) void goals.handleDeleteGoal(removing.id);
              setRemoving(null);
            }}
            className={`${PRIMARY_BUTTON} flex-1 bg-destructive`}
          >
            Delete
          </button>
        </div>
      </Sheet>

      <CreateGoalModal
        isOpen={goals.isCreateModalOpen}
        onClose={() => goals.setIsCreateModalOpen(false)}
        onSubmit={goals.handleCreateGoal}
      />
      <GoalForecastModal
        goal={goals.forecastModalGoal}
        onClose={() => goals.setForecastModalGoal(null)}
        onApplyPace={(goalId, pace) => goals.handleUpdateGoal(goalId, { monthly: pace, monthlyPace: pace })}
      />
    </div>
  );
}
