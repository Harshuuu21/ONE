import { prisma } from '../../config/database.js';
import { DAY_MS, formatDay, istParts, startOfDay } from '../../shared/utils/dates.js';
import { inr, num } from '../../shared/utils/money.js';
import { categoryLabel } from '../financial-intelligence/financial-intelligence.engine.js';
import { SafetyService } from '../community/safety.service.js';
import { FinancialIntelligenceService } from '../financial-intelligence/financial-intelligence.service.js';
import { PlanningService } from '../planning/planning.service.js';
import { RecommendationService } from '../recommendations/recommendation.service.js';
import { tripPhase } from '../trips/trip.engine.js';
import { balanceHistory, headline, spendingPace, summary } from './dashboard.engine.js';

type InsightKind = 'opportunity' | 'caution' | 'win' | 'nudge';
type EventType = 'deadline' | 'trip' | 'reminder' | 'milestone';

const CALENDAR_DAYS = 120;
const SIGNAL_KIND: Record<string, InsightKind> = { POSITIVE: 'win', WARNING: 'caution', CRITICAL: 'caution' };
const CAUTION_TYPES = ['CLOSE_GAP', 'GOAL_BEHIND', 'REDUCE_CATEGORY'];

const percent = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0);

/** Puts figures from the engines together for the home screens. Nothing is calculated twice. */
export class DashboardService {
  static async briefing(userId: string) {
    const now = new Date();
    const [{ picture, transactions }, safe, recommendations, signals, goals, trips, thread] = await Promise.all([
      FinancialIntelligenceService.getPicture(userId),
      PlanningService.safeToSpend(userId),
      RecommendationService.list(userId, 4),
      FinancialIntelligenceService.listSignals(userId),
      prisma.goal.findMany({ where: { userId, isCompleted: false } }),
      prisma.trip.findMany({ where: { userId, isCompleted: false }, orderBy: { startDate: 'asc' } }),
      prisma.communityPost.findFirst({
        where: {
          hiddenAt: null,
          authorId: { notIn: [userId, ...(await SafetyService.blockedIds(userId))] },
          circle: { hiddenAt: null, members: { some: { userId } } },
        },
        include: { circle: { select: { name: true } }, _count: { select: { replies: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const topGoal = goals
      .map((g) => ({
        id: g.id,
        title: g.title,
        progress: percent(num(g.currentAmount), num(g.targetAmount)),
        isDemo: g.isDemo,
      }))
      // The member's own goals come before simulated ones
      .sort((a, b) => Number(a.isDemo) - Number(b.isDemo) || b.progress - a.progress)[0];
    const trip = trips.find((t) => t.status !== 'CANCELLED' && tripPhase({ ...t, saved: num(t.saved) }, now) !== 'completed');
    const pace = spendingPace(transactions, now);

    return {
      headline: headline(pace, picture),
      summary: summary(picture, topGoal ?? null),
      dataSource: picture.dataSource,
      confidence: picture.confidence,
      safeToSpend: safe.amount,
      safeToSpendNote: safe.reasoning.join(' '),
      health: picture.health,
      pace,
      topGoal: topGoal ?? null,
      upcomingTrip: trip
        ? { id: trip.id, destination: trip.destination, progress: percent(num(trip.saved), num(trip.budget)) }
        : null,
      /** The newest discussion in a circle this member joined. */
      circle: thread?.circle
        ? { name: thread.circle.name, title: thread.title, replies: thread._count.replies, isDemo: thread.isDemo }
        : null,
      insights: [
        ...recommendations.map((r) => ({
          id: r.id,
          source: 'RECOMMENDATION' as const,
          kind: (CAUTION_TYPES.includes(r.type) ? 'caution' : 'opportunity') as InsightKind,
          title: r.title,
          body: r.body,
          action: r.actionLabel ?? 'Open',
          href: r.actionHref ?? '/dashboard',
        })),
        ...signals
          .filter((s) => s.severity === 'POSITIVE')
          .slice(0, 1)
          .map((s) => ({
            id: s.id,
            source: 'SIGNAL' as const,
            kind: SIGNAL_KIND[s.severity] ?? ('nudge' as InsightKind),
            title: s.title,
            body: s.detail,
            action: 'See reports',
            href: '/reports',
          })),
      ],
    };
  }

  /** Everything with a date in the next few months, soonest first. */
  static async calendar(userId: string) {
    const from = startOfDay(new Date());
    const to = new Date(from.getTime() + CALENDAR_DAYS * DAY_MS);
    const range = { gte: from, lte: to };
    const [{ picture }, goals, trips, loans, installments, incoming, consents] = await Promise.all([
      FinancialIntelligenceService.getPicture(userId),
      prisma.goal.findMany({ where: { userId, isCompleted: false, deadline: range } }),
      prisma.trip.findMany({ where: { userId, status: { not: 'CANCELLED' }, startDate: range } }),
      prisma.loan.findMany({ where: { userId, status: 'ACTIVE', nextPaymentDate: range } }),
      prisma.lendingInstallment.findMany({
        where: { status: { not: 'PAID' }, dueDate: { lte: to }, request: { userId, status: { in: ['ACTIVE', 'REPAYMENT'] } } },
        include: { request: { select: { reason: true } } },
      }),
      prisma.lendingInstallment.findMany({
        where: {
          status: { not: 'PAID' },
          dueDate: range,
          request: { status: { in: ['ACTIVE', 'REPAYMENT'] }, contributions: { some: { lenderId: userId } } },
        },
        include: { request: { select: { reason: true } } },
      }),
      prisma.consent.findMany({ where: { userId, status: 'APPROVED', validUntil: range } }),
    ]);

    const events: { id: string; title: string; type: EventType; at: Date; href: string }[] = [
      ...goals.map((g) => ({ id: `goal-${g.id}`, title: `${g.title} target date`, type: 'milestone' as const, at: g.deadline!, href: '/goals' })),
      ...trips.map((t) => ({ id: `trip-${t.id}`, title: `${t.destination} trip starts`, type: 'trip' as const, at: t.startDate!, href: '/trips' })),
      ...loans.map((l) => ({
        id: `loan-${l.id}`,
        title: `${l.lenderName} payment of ${inr(num(l.monthlyEmi))}`,
        type: 'deadline' as const,
        at: l.nextPaymentDate!,
        href: '/wallet',
      })),
      ...installments.map((i) => ({
        id: `repay-${i.id}`,
        title: `Repay ${inr(num(i.amount))} for "${i.request.reason}"`,
        type: 'deadline' as const,
        at: i.dueDate,
        href: '/community',
      })),
      ...incoming.map((i) => ({
        id: `incoming-${i.id}`,
        title: `Repayment due to you for "${i.request.reason}"`,
        type: 'reminder' as const,
        at: i.dueDate,
        href: '/community',
      })),
      ...picture.recurring
        .filter((r) => r.nextExpectedDate >= from && r.nextExpectedDate <= to)
        .map((r) => ({
          id: `recurring-${r.key}`,
          title: `${r.label}, usually ${inr(r.averageAmount)}`,
          type: 'reminder' as const,
          at: r.nextExpectedDate,
          href: '/activity',
        })),
      ...consents.map((c) => ({
        id: `consent-${c.id}`,
        title: 'Bank data consent ends',
        type: 'deadline' as const,
        at: c.validUntil,
        href: '/settings',
      })),
    ];
    return events.sort((a, b) => a.at.getTime() - b.at.getTime()).map((e) => ({ ...e, date: formatDay(e.at) }));
  }

  static async reports(userId: string, months: number) {
    const { picture, transactions } = await FinancialIntelligenceService.getPicture(userId);
    return {
      dataSource: picture.dataSource,
      confidence: picture.confidence,
      periodDays: picture.windowDays,
      monthlyIncome: picture.monthlyIncome,
      monthlySpending: picture.monthlyExpenses,
      monthlySavings: picture.monthlySurplus,
      savingsRate: picture.savingsRate,
      health: picture.health,
      categories: picture.categories.map((c) => ({
        key: c.category,
        label: categoryLabel(c.category),
        amount: c.amount,
        share: c.share,
      })),
      history: FinancialIntelligenceService.monthlyHistory(transactions, months),
    };
  }

  /** The balance line and the moments behind it, all from stored records. */
  static async journey(userId: string) {
    const [{ picture, transactions }, user, goals, firstLink, firstBacked, repaid, trip] = await Promise.all([
      FinancialIntelligenceService.getPicture(userId),
      prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      prisma.goal.findMany({ where: { userId, isCompleted: true, isDemo: false }, orderBy: { completedAt: 'asc' } }),
      prisma.linkedBankAccount.findFirst({ where: { userId }, orderBy: { linkedAt: 'asc' } }),
      prisma.lendingContribution.findFirst({ where: { lenderId: userId }, orderBy: { createdAt: 'asc' } }),
      prisma.lendingRequest.findFirst({ where: { userId, status: 'COMPLETED' }, orderBy: { closedAt: 'asc' } }),
      prisma.trip.findFirst({ where: { userId, status: 'FUNDED' }, orderBy: { updatedAt: 'asc' } }),
    ]);
    const points =
      picture.liquidBalance == null
        ? []
        : balanceHistory(picture.liquidBalance, FinancialIntelligenceService.monthlyHistory(transactions, 12));
    const start = points[0]?.value ?? null;
    const now = picture.liquidBalance;

    const moments: { at: Date; title: string; note: string }[] = [
      { at: user.createdAt, title: 'Joined ONE', note: 'The first step.' },
    ];
    if (firstLink) {
      moments.push({ at: firstLink.linkedAt, title: 'Linked your first account', note: firstLink.bankName });
    }
    for (const g of goals) {
      moments.push({ at: g.completedAt ?? g.updatedAt, title: `Reached ${g.title}`, note: `${inr(num(g.targetAmount))} saved.` });
    }
    if (firstBacked) {
      moments.push({ at: firstBacked.createdAt, title: 'Backed a member', note: 'Your first community contribution.' });
    }
    if (repaid) moments.push({ at: repaid.closedAt ?? repaid.updatedAt, title: 'Repaid a community loan', note: repaid.reason });
    if (trip) moments.push({ at: trip.updatedAt, title: `Funded ${trip.destination}`, note: 'The whole budget is saved.' });

    return {
      dataSource: picture.dataSource,
      balanceNow: now,
      balanceStart: start,
      change: now != null && start != null ? now - start : null,
      growthPercent: now != null && start != null && start > 0 ? Math.round(((now - start) / start) * 100) : null,
      totalDebt: picture.totalDebt,
      /** Loan payments are tracked separately, so the balance line does not include them. */
      monthlyLoanPayments: picture.monthlyDebtPayments,
      points,
      milestones: moments
        .sort((a, b) => a.at.getTime() - b.at.getTime())
        .map((m) => ({ year: String(istParts(m.at).year), date: formatDay(m.at), title: m.title, note: m.note })),
    };
  }
}
