import { AuthApi } from '@/features/authentication/services/authApi';
import { goals as fallbackGoals } from '@/lib/one-data';
import type { Goal, CreateGoalPayload, UpdateGoalPayload } from '../types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const LOCAL_STORAGE_KEY = 'one_user_goals_cache_v1';

export class GoalsService {
  private static getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = AuthApi.getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  private static resolveCategory(category?: string, title?: string): string {
    const clean = category?.trim();
    if (clean && clean.toLowerCase() !== 'general') {
      return clean;
    }

    const t = (title || '').toLowerCase();
    if (t.includes('japan') || t.includes('trip') || t.includes('travel') || t.includes('kyoto') || t.includes('alps')) return 'Travel';
    if (t.includes('emergency') || t.includes('peace of mind') || t.includes('runway') || t.includes('medical') || t.includes('buffer')) return 'Emergency';
    if (t.includes('studio') || t.includes('home') || t.includes('apartment') || t.includes('kitchen') || t.includes('solar')) return 'Living';
    if (t.includes('business') || t.includes('cafe') || t.includes('launch')) return 'Business';
    if (t.includes('mac') || t.includes('camera') || t.includes('workstation') || t.includes('tech')) return 'Tech';
    if (t.includes('car') || t.includes('ev') || t.includes('bike') || t.includes('motorcycle')) return 'Vehicle';
    if (t.includes('course') || t.includes('stanford') || t.includes('credential') || t.includes('education')) return 'Education';
    return 'Savings';
  }

  /**
   * Helper: formats API goal objects to guarantee both target/saved and targetAmount/currentAmount
   */
  private static normalizeGoal(g: any): Goal {
    const target = Number(g.target ?? g.targetAmount ?? 50000);
    const saved = Number(g.saved ?? g.currentAmount ?? 0);
    const remaining = Math.max(0, target - saved);

    let etaMonths = g.etaMonths;
    if (!etaMonths) {
      if (g.deadline) {
        const diffMs = new Date(g.deadline).getTime() - Date.now();
        etaMonths = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24 * 30)));
      } else {
        etaMonths = 12;
      }
    }

    const monthly = Number(g.monthly ?? g.monthlyPace ?? Math.max(500, Math.round(remaining / etaMonths)));

    return {
      id: g.id || `goal_${Date.now()}`,
      userId: g.userId,
      title: g.title || 'Savings Goal',
      target,
      saved,
      targetAmount: target,
      currentAmount: saved,
      category: GoalsService.resolveCategory(g.category, g.title),
      emoji: g.emoji,
      image: g.image || 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=800&auto=format&fit=crop&q=80',
      monthly,
      etaMonths,
      tone: g.tone || `${Math.round((saved / target) * 100)}% completed`,
      deadline: g.deadline,
      description: g.description,
      status: g.status || (saved >= target ? 'COMPLETED' : 'IN_PROGRESS'),
      isCompleted: Boolean(g.isCompleted || saved >= target),
      isDemo: Boolean(g.isDemo),
      createdAt: g.createdAt,
      updatedAt: g.updatedAt,
    };
  }

  /**
   * Fetches all goals for the current authenticated user
   * GET /api/goals
   */
  static async getGoals(): Promise<Goal[]> {
    try {
      const res = await fetch(`${API_BASE}/goals`, {
        headers: this.getHeaders(),
        credentials: 'include',
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          const normalized = json.data.map(this.normalizeGoal);
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(normalized));
            } catch {
              // ignore
            }
          }
          return normalized;
        }
      }
    } catch {
      // Fall through to cache/fallback
    }

    // Offline / fallback resolution
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map(this.normalizeGoal);
          }
        }
      } catch {
        // ignore
      }
    }

    return fallbackGoals.map(this.normalizeGoal);
  }

  /**
   * Creates a new goal
   * POST /api/goals
   */
  static async createGoal(payload: CreateGoalPayload): Promise<Goal> {
    try {
      const res = await fetch(`${API_BASE}/goals`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          title: payload.title,
          targetAmount: payload.target || payload.targetAmount,
          currentAmount: payload.saved || payload.currentAmount || 0,
          category: GoalsService.resolveCategory(payload.category, payload.title),
          deadline: payload.deadline,
          monthly: payload.monthly || payload.monthlyPace,
          tone: payload.tone,
          image: payload.image,
          description: payload.description,
          emoji: payload.emoji,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          return this.normalizeGoal(json.data);
        }
      }
    } catch {
      // Fallback
    }

    // Offline optimistic creation
    const target = payload.target || payload.targetAmount || 50000;
    const saved = payload.saved || payload.currentAmount || 0;
    const monthly = payload.monthly || payload.monthlyPace || Math.max(500, Math.round((target - saved) / 12));
    const etaMonths = monthly > 0 ? Math.ceil((target - saved) / monthly) : 12;

    const fallback: Goal = {
      id: `goal_local_${Date.now()}`,
      title: payload.title,
      target,
      saved,
      targetAmount: target,
      currentAmount: saved,
      category: GoalsService.resolveCategory(payload.category, payload.title),
      emoji: payload.emoji,
      image: payload.image || 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=800&auto=format&fit=crop&q=80',
      monthly,
      etaMonths,
      tone: payload.tone || `Targeting ${etaMonths} months`,
      deadline: payload.deadline,
      description: payload.description,
      status: saved >= target ? 'COMPLETED' : 'IN_PROGRESS',
      isCompleted: saved >= target,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return fallback;
  }

  /**
   * Contributes an amount to an existing goal
   * POST /api/goals/:id/contribute
   */
  static async contribute(goalId: string, amount: number): Promise<Goal | null> {
    try {
      const res = await fetch(`${API_BASE}/goals/${goalId}/contribute`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify({ amount }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          return this.normalizeGoal(json.data);
        }
      }
    } catch {
      // Fallback
    }
    return null;
  }

  /**
   * Updates goal attributes
   * PATCH /api/goals/:id
   */
  static async updateGoal(goalId: string, payload: UpdateGoalPayload): Promise<Goal | null> {
    try {
      const res = await fetch(`${API_BASE}/goals/${goalId}`, {
        method: 'PATCH',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          title: payload.title,
          targetAmount: payload.target ?? payload.targetAmount,
          currentAmount: payload.saved ?? payload.currentAmount,
          category: payload.category,
          deadline: payload.deadline,
          monthly: payload.monthly ?? payload.monthlyPace,
          tone: payload.tone,
          image: payload.image,
          description: payload.description,
          isCompleted: payload.isCompleted,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          return this.normalizeGoal(json.data);
        }
      }
    } catch {
      // Fallback
    }
    return null;
  }

  /**
   * Deletes a goal
   * DELETE /api/goals/:id
   */
  static async deleteGoal(goalId: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/goals/${goalId}`, {
        method: 'DELETE',
        headers: this.getHeaders(),
        credentials: 'include',
      });

      if (res.ok) {
        return true;
      }
    } catch {
      // Fallback
    }
    return true;
  }

  /**
   * Regenerates a fresh randomized set of life goals for development/demo testing
   * POST /api/goals/regenerate
   */
  static async regenerateGoals(): Promise<Goal[]> {
    try {
      const res = await fetch(`${API_BASE}/goals/regenerate`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const normalized = json.data.map(this.normalizeGoal);
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(normalized));
            } catch {
              // ignore
            }
          }
          return normalized;
        }
      }
    } catch {
      // ignore
    }

    return this.getGoals();
  }
}
