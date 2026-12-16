import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { addMonths, formatMonth } from '../../shared/utils/dates.js';
import { num, round2 } from '../../shared/utils/money.js';
import { PlanningService, monthsUntil } from '../planning/planning.service.js';
import { goalPresentation } from './goal.presentation.js';
import { ContributeGoalInput, CreateGoalInput, UpdateGoalInput } from './goal.schema.js';

type Goal = Prisma.GoalGetPayload<object>;

const DEFAULT_MONTHS = 12;
const MAX_MONTHS = 1200;

const monthsToSave = (remaining: number, monthly: number) =>
  monthly > 0 ? Math.min(MAX_MONTHS, Math.max(1, Math.ceil(remaining / monthly))) : DEFAULT_MONTHS;

const cleanCategory = (category?: string) => {
  const value = category?.trim();
  return value && value.toLowerCase() !== 'general' ? value : 'Savings';
};

/** The pace and the deadline describe the same plan, so whichever one is missing is derived. */
function plan(remaining: number, monthly?: number, deadline?: Date) {
  const months = deadline
    ? monthsUntil(deadline, DEFAULT_MONTHS)
    : monthly
      ? monthsToSave(remaining, monthly)
      : DEFAULT_MONTHS;
  return {
    monthlyTarget: round2(monthly ?? Math.ceil(remaining / months)),
    deadline: deadline ?? addMonths(new Date(), months),
  };
}

function serialize(goal: Goal) {
  const target = num(goal.targetAmount);
  const saved = num(goal.currentAmount);
  const remaining = round2(Math.max(0, target - saved));
  const monthly = num(goal.monthlyTarget) || Math.ceil(remaining / monthsUntil(goal.deadline, DEFAULT_MONTHS));
  const look = goalPresentation(goal.category);
  return {
    id: goal.id,
    userId: goal.userId,
    title: goal.title,
    description: goal.description ?? '',
    targetAmount: target,
    currentAmount: saved,
    target, // Name used by the web app
    saved, // Name used by the web app
    remaining,
    progress: Math.min(100, Math.round((saved / target) * 100)),
    category: goal.category,
    deadline: goal.deadline,
    status: goal.status,
    isCompleted: goal.isCompleted,
    isDemo: goal.isDemo,
    monthly,
    etaMonths: remaining === 0 ? 0 : monthsToSave(remaining, monthly),
    image: goal.image ?? look.image,
    emoji: goal.emoji ?? look.emoji,
    tone: goal.tone ?? (goal.deadline ? `Aiming for ${formatMonth(goal.deadline)}` : 'Saving at your own pace'),
    completedAt: goal.completedAt,
    createdAt: goal.createdAt,
    updatedAt: goal.updatedAt,
  };
}

export class GoalService {
  static async listUserGoals(userId: string) {
    const goals = await prisma.goal.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
    return goals.map(serialize);
  }

  static async getGoal(userId: string, id: string) {
    const goal = await prisma.goal.findFirst({
      where: { id, userId },
      include: { contributions: { orderBy: { createdAt: 'desc' }, take: 50 } },
    });
    if (!goal) throw new NotFoundError('Goal not found');
    return {
      ...serialize(goal),
      contributions: goal.contributions.map((c) => ({
        id: c.id,
        amount: num(c.amount),
        note: c.note,
        createdAt: c.createdAt,
      })),
    };
  }

  /** Creates the goal and returns the planning engine's view of whether it is affordable. */
  static async createGoal(userId: string, input: CreateGoalInput) {
    const target = input.targetAmount ?? input.target;
    if (!target) throw new BadRequestError('Target amount is required');
    const saved = input.saved ?? input.currentAmount;
    const isCompleted = saved >= target;
    const timing = plan(
      round2(Math.max(0, target - saved)),
      input.monthly ?? input.monthlyPace,
      input.deadline ? new Date(input.deadline) : undefined
    );
    const decision = await PlanningService.canCreateGoal(userId, {
      targetAmount: target,
      currentAmount: saved,
      deadline: timing.deadline.toISOString(),
    });

    const goal = await EventBus.transaction(async (tx) => {
      const row = await tx.goal.create({
        data: {
          userId,
          title: input.title,
          description: input.description,
          category: cleanCategory(input.category),
          targetAmount: target,
          currentAmount: saved,
          ...timing,
          image: input.image,
          emoji: input.emoji,
          tone: input.tone,
          isCompleted,
          status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
          completedAt: isCompleted ? new Date() : null,
          contributions: saved > 0 ? { create: { userId, amount: saved, note: 'Already saved' } } : undefined,
        },
      });
      await EventBus.publish(tx, {
        type: 'goal.created',
        userId,
        aggregateId: row.id,
        payload: { title: row.title, target },
      });
      return row;
    });
    return { ...serialize(goal), decision };
  }

  static async updateGoal(userId: string, id: string, input: UpdateGoalInput) {
    const goal = await EventBus.transaction(async (tx) => {
      const current = await this.lock(tx, userId, id);
      const target = input.targetAmount ?? input.target ?? num(current.targetAmount);
      const before = num(current.currentAmount);
      const saved = input.currentAmount ?? input.saved ?? before;
      const isCompleted = input.isCompleted ?? saved >= target;
      const monthly = input.monthly ?? input.monthlyPace;
      const remaining = round2(Math.max(0, target - saved));
      const replan = monthly != null || input.deadline || target !== num(current.targetAmount);
      const timing = replan
        ? plan(remaining, monthly, input.deadline ? new Date(input.deadline) : monthly ? undefined : current.deadline ?? undefined)
        : {};

      const change = round2(saved - before);
      if (change !== 0) {
        await tx.goalContribution.create({ data: { goalId: id, userId, amount: change, note: 'Balance corrected' } });
      }
      const row = await tx.goal.update({
        where: { id },
        data: {
          title: input.title,
          description: input.description,
          category: input.category ? cleanCategory(input.category) : undefined,
          image: input.image,
          emoji: input.emoji,
          tone: input.tone,
          targetAmount: target,
          currentAmount: saved,
          ...timing,
          isCompleted,
          status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
          completedAt: isCompleted ? current.completedAt ?? new Date() : null,
        },
      });
      await EventBus.publish(tx, { type: 'goal.updated', userId, aggregateId: id, payload: { title: row.title } });
      if (isCompleted && !current.isCompleted) await this.publishCompleted(tx, row);
      return row;
    });
    return serialize(goal);
  }

  /** Adds money to a goal. Anything above the remaining amount is not taken. */
  static async contributeGoal(userId: string, id: string, input: ContributeGoalInput) {
    const goal = await EventBus.transaction(async (tx) => {
      const current = await this.lock(tx, userId, id);
      const remaining = round2(num(current.targetAmount) - num(current.currentAmount));
      if (current.isCompleted || remaining <= 0) throw new ConflictError('This goal is already complete');
      const amount = round2(Math.min(input.amount, remaining));
      const isCompleted = amount >= remaining;

      const contribution = await tx.goalContribution.create({
        data: { goalId: id, userId, amount, note: input.note },
      });
      const row = await tx.goal.update({
        where: { id },
        data: {
          currentAmount: { increment: amount },
          isCompleted,
          status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
          completedAt: isCompleted ? new Date() : null,
        },
      });
      await EventBus.publish(tx, {
        type: 'goal.contributed',
        userId,
        aggregateId: id,
        payload: { title: row.title, amount, contributionId: contribution.id },
      });
      if (isCompleted) await this.publishCompleted(tx, row);
      return row;
    });
    return serialize(goal);
  }

  static async deleteGoal(userId: string, id: string) {
    await EventBus.transaction(async (tx) => {
      const goal = await this.lock(tx, userId, id);
      await tx.goal.delete({ where: { id } });
      await EventBus.publish(tx, { type: 'goal.deleted', userId, aggregateId: id, payload: { title: goal.title } });
    });
    return { id };
  }

  private static publishCompleted(tx: Prisma.TransactionClient, goal: Goal) {
    return EventBus.publish(tx, {
      type: 'goal.completed',
      userId: goal.userId,
      aggregateId: goal.id,
      payload: { title: goal.title, target: num(goal.targetAmount), isDemo: goal.isDemo },
    });
  }

  /** Reads the member's goal and holds its row, so parallel contributions add up correctly. */
  private static async lock(tx: Prisma.TransactionClient, userId: string, id: string): Promise<Goal> {
    await tx.$queryRaw`SELECT id FROM goals WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
    const goal = await tx.goal.findFirst({ where: { id, userId } });
    if (!goal) throw new NotFoundError('Goal not found');
    return goal;
  }
}
