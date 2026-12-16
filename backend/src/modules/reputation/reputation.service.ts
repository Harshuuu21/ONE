import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { startOfDay } from '../../shared/utils/dates.js';
import { clamp } from '../../shared/utils/money.js';
import { PolicyService } from '../policies/policy.service.js';
import { DIMENSIONS, Dimension, Dimensions, dimensionFloor, reputationScore, reputationTitle } from './reputation.engine.js';

const EMPTY: Dimensions = {
  contribution: 0, reliability: 0, knowledge: 0, engagement: 0, collaboration: 0, leadership: 0, moderation: 0,
};

const DIMENSION_NOTES: Record<Dimension, string> = {
  contribution: 'Backing members and adding to savings circles',
  reliability: 'Repaying on time and finishing goals',
  knowledge: 'Posts other members found helpful',
  engagement: 'Taking part in discussions and groups',
  collaboration: 'Replying and joining shared goals',
  leadership: 'Starting groups and circles',
  moderation: 'Helping keep the community safe',
};

export class ReputationService {
  /**
   * Awards (or removes) points for one cause. `dedupeKey` names the cause, so a replayed
   * event or a repeated action cannot score twice. Gains are capped per dimension per day.
   */
  static async award(userId: string, rule: string, dedupeKey: string, reason: string): Promise<void> {
    const policy = await PolicyService.get('reputation');
    const points = policy.config.points[rule];
    if (!points) throw new Error(`Reputation policy has no rule "${rule}"`);
    const dimension = points.dimension as Dimension;

    await prisma.$transaction(async (tx) => {
      // Serialises awards for this member.
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      if (locked.length === 0) return;
      if (await tx.reputationEvent.findUnique({ where: { dedupeKey } })) return;

      let change = points.points;
      if (change > 0) {
        const today = await tx.reputationEvent.aggregate({
          where: { userId, dimension, points: { gt: 0 }, createdAt: { gte: startOfDay(new Date()) } },
          _sum: { points: true },
        });
        change = Math.min(change, Math.max(0, policy.config.dailyCapPerDimension - (today._sum.points ?? 0)));
      }

      const profile = await tx.reputationProfile.findUnique({ where: { userId } });
      const before = this.dimensionsOf(profile);
      const after = { ...before, [dimension]: clamp(before[dimension] + change, dimensionFloor(dimension), 100) };
      const scoreBefore = reputationScore(before, policy.config);
      const scoreAfter = reputationScore(after, policy.config);

      await tx.reputationEvent.create({
        data: { userId, dimension, points: change, reason, dedupeKey, scoreBefore, scoreAfter },
      });
      const data = { ...after, score: scoreAfter, policyVersion: policy.version };
      await tx.reputationProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      await tx.user.update({
        where: { id: userId },
        data: { reputationScore: scoreAfter, reputationTitle: reputationTitle(scoreAfter) },
      });
    });
  }

  private static dimensionsOf(profile: Prisma.ReputationProfileGetPayload<object> | null): Dimensions {
    if (!profile) return { ...EMPTY };
    return Object.fromEntries(DIMENSIONS.map((d) => [d, profile[d]])) as Dimensions;
  }

  static async getProfile(userId: string) {
    const [policy, user, profile, history, higher, members, completedGoals, replies, backed, completedLoans] =
      await Promise.all([
        PolicyService.get('reputation'),
        prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { reputationScore: true, reputationTitle: true } }),
        prisma.reputationProfile.findUnique({ where: { userId } }),
        prisma.reputationEvent.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 30 }),
        prisma.user.count({ where: { reputationScore: { gt: (await this.scoreOf(userId)) } } }),
        prisma.user.count(),
        prisma.goal.count({ where: { userId, isCompleted: true, isDemo: false } }),
        prisma.communityReply.count({ where: { authorId: userId } }),
        prisma.lendingContribution.count({ where: { lenderId: userId } }),
        prisma.lendingRequest.count({ where: { userId, status: 'COMPLETED' } }),
      ]);
    const dimensions = this.dimensionsOf(profile);
    return {
      score: user.reputationScore,
      max: 1000,
      title: user.reputationTitle,
      percentile: Math.max(1, Math.round(((higher + 1) / members) * 100)),
      facets: DIMENSIONS.map((d) => ({
        label: d.charAt(0).toUpperCase() + d.slice(1),
        value: dimensions[d],
        weight: policy.config.weights[d],
        note: DIMENSION_NOTES[d],
      })),
      milestones: [
        { id: 'first-reply', title: 'Helped a member with a reply', unlocked: replies > 0 },
        { id: 'first-backing', title: 'Backed your first member', unlocked: backed > 0 },
        { id: 'first-goal', title: 'Completed a goal', unlocked: completedGoals > 0 },
        { id: 'first-loan', title: 'Repaid a community loan in full', unlocked: completedLoans > 0 },
      ],
      history: history.map(({ id, dimension, points, reason, scoreAfter, createdAt }) => ({
        id, dimension, points, reason, scoreAfter, createdAt,
      })),
      policyVersion: policy.version,
    };
  }

  private static async scoreOf(userId: string) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { reputationScore: true } });
    return user.reputationScore;
  }
}
