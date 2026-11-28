'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { GoalsService } from '../services/goals.service';
import type { Goal, CreateGoalPayload, UpdateGoalPayload } from '../types';

export function useGoals() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [forecastModalGoal, setForecastModalGoal] = useState<Goal | null>(null);
  const [celebrateGoal, setCelebrateGoal] = useState<{ goal: Goal; amount: number } | null>(null);

  const fetchGoals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await GoalsService.getGoals();
      setGoals(data);
    } catch {
      setError('Unable to load life goals. Showing offline view.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const handleCreateGoal = useCallback(async (payload: CreateGoalPayload) => {
    setActionLoading('creating');
    try {
      const newGoal = await GoalsService.createGoal(payload);
      setGoals((prev) => [newGoal, ...prev]);
      setIsCreateModalOpen(false);
      return newGoal;
    } catch {
      setError('Failed to create goal');
      throw new Error('Failed to create goal');
    } finally {
      setActionLoading(null);
    }
  }, []);

  const handleContribute = useCallback(async (goal: Goal, customAmount?: number) => {
    const amount = customAmount ?? goal.monthly;
    setActionLoading(goal.id);
    try {
      const updated = await GoalsService.contribute(goal.id, amount);
      if (updated) {
        setGoals((prev) => prev.map((g) => (g.id === goal.id ? updated : g)));
        setCelebrateGoal({ goal: updated, amount });
      } else {
        // Optimistic local update
        const newSaved = goal.saved + amount;
        const newPct = Math.round((newSaved / goal.target) * 100);
        const optimistic: Goal = {
          ...goal,
          saved: newSaved,
          currentAmount: newSaved,
          status: newSaved >= goal.target ? 'COMPLETED' : 'IN_PROGRESS',
          isCompleted: newSaved >= goal.target,
          tone: `${newPct}% complete`,
        };
        setGoals((prev) => prev.map((g) => (g.id === goal.id ? optimistic : g)));
        setCelebrateGoal({ goal: optimistic, amount });
      }
    } catch {
      setError('Contribution failed');
    } finally {
      setActionLoading(null);
    }
  }, []);

  const handleUpdateGoal = useCallback(async (goalId: string, payload: UpdateGoalPayload) => {
    setActionLoading(goalId);
    try {
      const updated = await GoalsService.updateGoal(goalId, payload);
      if (updated) {
        setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      } else {
        setGoals((prev) =>
          prev.map((g) => (g.id === goalId ? { ...g, ...payload } : g))
        );
      }
    } catch {
      setError('Failed to update goal');
    } finally {
      setActionLoading(null);
    }
  }, []);

  const handleDeleteGoal = useCallback(async (goalId: string) => {
    setActionLoading(goalId);
    try {
      await GoalsService.deleteGoal(goalId);
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
    } catch {
      setError('Failed to delete goal');
    } finally {
      setActionLoading(null);
    }
  }, []);

  const handleRegenerate = useCallback(async () => {
    setActionLoading('regenerating');
    try {
      const fresh = await GoalsService.regenerateGoals();
      setGoals(fresh);
    } catch {
      setError('Failed to regenerate goals');
    } finally {
      setActionLoading(null);
    }
  }, []);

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
    goals,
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
  };
}
