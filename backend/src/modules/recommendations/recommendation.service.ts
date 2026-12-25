import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { NotFoundError } from '../../shared/errors/index.js';
import { num, round2 } from '../../shared/utils/money.js';
import { AAProviderFactory } from '../account-aggregator/adapters/providers/provider.factory.js';
import { FinancialIntelligenceService } from '../financial-intelligence/financial-intelligence.service.js';
import { emergencyFund, recommendedBudget } from '../planning/planning.engine.js';
import { monthsUntil } from '../planning/planning.service.js';
import { PolicyService } from '../policies/policy.service.js';
import { recommend } from './recommendation.engine.js';

const serialize = (r: Prisma.RecommendationGetPayload<object>) => ({
  ...r,
  impactAmount: r.impactAmount == null ? null : num(r.impactAmount),
});

export class RecommendationService {
  static async list(userId: string, take = 10) {
    const rows = await prisma.recommendation.findMany({
      where: { userId, status: 'ACTIVE' },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
      take,
    });
    return rows.map(serialize);
  }

  /** Recomputes suggestions. Ones that no longer apply expire; dismissed ones stay dismissed. */
  static async refresh(userId: string) {
    const [{ picture }, policy, goals, signals, linked, phones] = await Promise.all([
      FinancialIntelligenceService.getPicture(userId),
      PolicyService.get('planning'),
      prisma.goal.findMany({ where: { userId, isCompleted: false } }),
      prisma.financialSignal.findMany({ where: { userId, isActive: true, type: 'SPENDING_SPIKE' } }),
      prisma.account.count({ where: { userId, isConnected: true } }),
      prisma.captureDevice.count({ where: { userId, revokedAt: null } }),
    ]);
    const ctx = { picture, policy: policy.config, policyVersion: policy.version };
    // Only what the member can really do right now is suggested
    const canLinkBank = AAProviderFactory.list().some((provider) => provider.isAvailable);
    const drafts = recommend({
      picture,
      budget: recommendedBudget(ctx),
      emergency: emergencyFund(ctx),
      missingSource: linked + phones > 0 ? null : canLinkBank ? 'BANK' : 'TRACKING',
      spikes: signals.map((s) => {
        const evidence = s.evidence as { category: string; extra: number };
        return { category: evidence.category, extra: evidence.extra };
      }),
      goals: goals.map((g) => ({
        id: g.id,
        title: g.title,
        remaining: round2(Math.max(0, num(g.targetAmount) - num(g.currentAmount))),
        monthsLeft: monthsUntil(g.deadline, 12),
        monthlyTarget: num(g.monthlyTarget),
      })),
    });

    await prisma.$transaction(async (tx) => {
      for (const { dedupeKey, ...draft } of drafts) {
        const data = { ...draft, policyVersion: policy.version };
        const existing = await tx.recommendation.findUnique({ where: { userId_dedupeKey: { userId, dedupeKey } } });
        if (!existing) {
          await tx.recommendation.create({ data: { userId, dedupeKey, ...data } });
        } else if (existing.status === 'ACTIVE' || existing.status === 'EXPIRED') {
          await tx.recommendation.update({ where: { id: existing.id }, data: { ...data, status: 'ACTIVE' } });
        }
      }
      await tx.recommendation.updateMany({
        where: { userId, status: 'ACTIVE', dedupeKey: { notIn: drafts.map((d) => d.dedupeKey) } },
        data: { status: 'EXPIRED' },
      });
    });
  }

  static async respond(userId: string, id: string, status: 'ACCEPTED' | 'DISMISSED') {
    const { count } = await prisma.recommendation.updateMany({ where: { id, userId, status: 'ACTIVE' }, data: { status } });
    if (count === 0) throw new NotFoundError('Recommendation not found');
    return { id, status };
  }
}
