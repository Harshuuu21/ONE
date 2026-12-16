'use client';

import { useMemo, useState } from 'react';
import { useResource } from '@/hooks/useResource';
import { errorMessage } from '@/services/api';
import { GoalsService } from '../services/goals.service';
import type { Goal, CreateGoalPayload, UpdateGoalPayload } from '../types';

const NO_GOALS: Goal[] = [];

export function useGoals() {
  const { data, loading, error: loadError, reload } = useResource('goals', GoalsService.getGoals);
  const goals = data ?? NO_GOALS;
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [forecastModalGoal, setForecastModalGoal] = useState<Goal | null>(null);
  const [celebrateGoal, setCelebrateGoal] = useState<{ goal: Goal; amount: number } | null>(null);

  /** Saves, then shows the list the server now holds. Returns undefined when the save failed. */
  const run = async <T,>(label: string, action: () => Promise<T>): Promise<T | undefined> => {
    setActionLoading(label);
    setActionError(null);
    try {
      const result = await action();
      await reload(true);
      return result;
    } catch (err) {
      setActionError(errorMessage(err));
      return undefined;
    } finally {
      setActionLoading(null);
    }
  };

  /** Errors are thrown so the form can stay open and show them. */
  const handleCreateGoal = async (payload: CreateGoalPayload) => {
    const goal = await GoalsService.createGoal(payload);
    await reload(true);
    setIsCreateModalOpen(false);
    return goal;
  };

  const handleContribute = async (goal: Goal) => {
    const amount = Math.min(goal.monthly, goal.target - goal.saved);
    const updated = await run(goal.id, () => GoalsService.contribute(goal.id, amount));
    if (updated) setCelebrateGoal({ goal: updated, amount });
  };

  /** Errors are thrown so the forecast dialog can show them. */
  const handleUpdateGoal = async (goalId: string, payload: UpdateGoalPayload) => {
    await GoalsService.updateGoal(goalId, payload);
    await reload(true);
  };

  const handleDeleteGoal = (goalId: string) => run(goalId, () => GoalsService.deleteGoal(goalId));
  const handleRegenerate = () => run('regenerating', GoalsService.regenerateGoals);

  const categories = useMemo(() => {
    const set = new Set<string>();
    goals.forEach((g) => {
      if (g.category) set.add(g.category);
    });
    return ['ALL', ...Array.from(set)];
  }, [goals]);

  const filteredGoals = useMemo(() => {
    if (categoryFilter === 'ALL') return goals;
    return goals.filter((g) => g.category?.toLowerCase() === categoryFilter.toLowerCase());
  }, [goals, categoryFilter]);

  const metrics = useMemo(() => {
    const totalTarget = goals.reduce((acc, g) => acc + (g.target || 0), 0);
    const totalSaved = goals.reduce((acc, g) => acc + (g.saved || 0), 0);
    const totalMonthly = goals.reduce((acc, g) => acc + (g.monthly || 0), 0);
    const overallProgress = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
    return {
      totalTarget,
      totalSaved,
      totalMonthly,
      overallProgress,
      count: goals.length,
    };
  }, [goals]);

  return {
    filteredGoals,
    categories,
    categoryFilter,
    setCategoryFilter,
    loading,
    error: actionError ?? loadError,
    actionLoading,
    metrics,
    fetchGoals: () => {
      setActionError(null);
      return reload();
    },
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
  };
}
