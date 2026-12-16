import { api } from '@/services/api';
import type { CreateGoalPayload, Goal, UpdateGoalPayload } from '../types';

export const GoalsService = {
  getGoals: () => api.get<Goal[]>('/goals'),
  createGoal: (input: CreateGoalPayload) => api.post<Goal>('/goals', input),
  updateGoal: (id: string, input: UpdateGoalPayload) => api.patch<Goal>(`/goals/${id}`, input),
  contribute: (id: string, amount: number) => api.post<Goal>(`/goals/${id}/contribute`, { amount }),
  deleteGoal: (id: string) => api.delete(`/goals/${id}`),
  /** Replaces demo goals only. Goals the member created stay. */
  regenerateGoals: () => api.post<Goal[]>('/goals/regenerate'),
};
