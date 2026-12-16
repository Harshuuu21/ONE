import { prisma } from '../../config/database.js';
import { num, sum } from '../../shared/utils/money.js';
import { DAY_MS } from '../../shared/utils/dates.js';
import { FinancialIntelligenceService } from '../financial-intelligence/financial-intelligence.service.js';
import { PolicyService } from '../policies/policy.service.js';
import * as engine from './planning.engine.js';
import { CanAffordTripInput, CanCreateGoalInput } from './planning.schema.js';

export const monthsUntil = (date: Date | null | undefined, fallback: number): number =>
  date ? Math.max(1, Math.ceil((date.getTime() - Date.now()) / (30.44 * DAY_MS))) : fallback;

const DEFAULT_TRIP_MONTHS = 6;

/** Other modules ask these questions instead of reading financial data themselves. */
export class PlanningService {
  private static async context(userId: string) {
    const [{ picture }, policy] = await Promise.all([
      FinancialIntelligenceService.getPicture(userId),
      PolicyService.get('planning'),
    ]);
    return { picture, policy: policy.config, policyVersion: policy.version };
  }

  static async recommendedBudget(userId: string) {
    return engine.recommendedBudget(await this.context(userId));
  }

  static async emergencyFund(userId: string) {
    return engine.emergencyFund(await this.context(userId));
  }

  private static async goalsMonthly(userId: string, excludeGoalId?: string) {
    const goals = await prisma.goal.findMany({
      where: { userId, isCompleted: false, id: excludeGoalId ? { not: excludeGoalId } : undefined },
      select: { monthlyTarget: true },
    });
    return sum(goals.map((g) => num(g.monthlyTarget)));
  }

  static async safeToSpend(userId: string) {
    const [ctx, goalsMonthly] = await Promise.all([this.context(userId), this.goalsMonthly(userId)]);
    return engine.safeToSpend(ctx, { goalsMonthly });
  }

  static async canAffordTrip(userId: string, input: CanAffordTripInput) {
    return engine.canAffordTrip(await this.context(userId), {
      budget: input.budget,
      saved: input.saved ?? 0,
      monthsUntil: monthsUntil(input.startDate ? new Date(input.startDate) : null, DEFAULT_TRIP_MONTHS),
    });
  }

  static async canCreateGoal(userId: string, input: CanCreateGoalInput) {
    return engine.canCreateGoal(await this.context(userId), {
      target: input.targetAmount,
      saved: input.currentAmount ?? 0,
      months: monthsUntil(input.deadline ? new Date(input.deadline) : null, 12),
      otherGoalsMonthly: await this.goalsMonthly(userId, input.excludeGoalId),
    });
  }

  static async canLendMoney(userId: string, amount: number) {
    return engine.canLendMoney(await this.context(userId), { amount });
  }

  static async overview(userId: string) {
    const [ctx, goalsMonthly] = await Promise.all([this.context(userId), this.goalsMonthly(userId)]);
    return {
      budget: engine.recommendedBudget(ctx),
      emergencyFund: engine.emergencyFund(ctx),
      safeToSpend: engine.safeToSpend(ctx, { goalsMonthly }),
    };
  }
}
