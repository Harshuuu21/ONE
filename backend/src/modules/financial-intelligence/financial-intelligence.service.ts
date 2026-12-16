import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { num, round2, sum } from '../../shared/utils/money.js';
import { dayKey, monthKey, startOfDay, startOfMonth, startOfWeek, weekKey } from '../../shared/utils/dates.js';
import { PolicyService } from '../policies/policy.service.js';
import { buildPicture, cashflow, categoryTotals, detectSignals } from './financial-intelligence.engine.js';
import { DebtInput, FinancialPicture, TxInput } from './financial-intelligence.types.js';

const HISTORY_MONTHS = 12;

export class FinancialIntelligenceService {
  static async loadTransactions(
    userId: string,
    since = startOfMonth(new Date(), -HISTORY_MONTHS)
  ): Promise<TxInput[]> {
    const rows = await prisma.transaction.findMany({
      where: { userId, date: { gte: since } },
      select: {
        id: true, title: true, merchant: true, amount: true, type: true,
        category: true, status: true, date: true, isDemo: true,
      },
      orderBy: { date: 'desc' },
    });
    return rows.map((r) => ({ ...r, amount: num(r.amount) }));
  }

  /** Bank loans and sandbox community loans together. */
  private static async loadDebts(userId: string): Promise<DebtInput[]> {
    const [loans, borrowed] = await Promise.all([
      prisma.loan.findMany({ where: { userId, status: 'ACTIVE' } }),
      prisma.lendingRequest.findMany({
        where: { userId, status: { in: ['ACTIVE', 'REPAYMENT', 'DISPUTED', 'DEFAULTED'] } },
        include: { installments: { where: { status: { not: 'PAID' } }, orderBy: { number: 'asc' } } },
      }),
    ]);
    return [
      ...loans.map((l) => ({
        label: l.lenderName,
        monthlyPayment: num(l.monthlyEmi),
        outstanding: num(l.outstandingBalance),
        nextPaymentDate: l.nextPaymentDate,
      })),
      ...borrowed
        .filter((b) => b.installments.length > 0)
        .map((b) => ({
          label: `Community loan: ${b.reason}`,
          monthlyPayment: num(b.installments[0].amount),
          outstanding: sum(b.installments.map((i) => num(i.principal))),
          nextPaymentDate: b.installments[0].dueDate,
        })),
    ];
  }

  /** Money set aside through ONE that is still inside the linked balance. */
  private static async loadEarmarked(userId: string): Promise<number> {
    const [goals, trips, lent] = await Promise.all([
      prisma.goalContribution.aggregate({ where: { userId }, _sum: { amount: true } }),
      prisma.trip.aggregate({ where: { userId, status: { not: 'CANCELLED' } }, _sum: { saved: true } }),
      prisma.lendingContribution.aggregate({
        where: { lenderId: userId, request: { status: { notIn: ['CANCELLED', 'REJECTED', 'COMPLETED'] } } },
        _sum: { amount: true, repaidAmount: true },
      }),
    ]);
    const outstandingLent = Math.max(0, num(lent._sum.amount) - num(lent._sum.repaidAmount));
    return round2(num(goals._sum.amount) + num(trips._sum.saved) + outstandingLent);
  }

  /** Linked accounts first; the labelled demo balance only when nothing is linked; otherwise unknown. */
  static async loadLiquidBalance(userId: string): Promise<number | null> {
    const [accounts, demo] = await Promise.all([
      prisma.account.findMany({
        where: { userId, isConnected: true, accountType: { in: ['SAVINGS', 'CHECKING'] } },
      }),
      prisma.demoDataProfile.findUnique({ where: { userId } }),
    ]);
    if (accounts.length > 0) return sum(accounts.map((a) => num(a.balance)));
    return demo?.status === 'COMPLETED' ? num(demo.closingBalance) : null;
  }

  static async getPicture(userId: string): Promise<{ picture: FinancialPicture; transactions: TxInput[] }> {
    const [policy, transactions, debts, earmarked, liquidBalance] = await Promise.all([
      PolicyService.get('intelligence'),
      this.loadTransactions(userId),
      this.loadDebts(userId),
      this.loadEarmarked(userId),
      this.loadLiquidBalance(userId),
    ]);
    const picture = buildPicture({
      now: new Date(),
      transactions,
      debts,
      earmarked,
      liquidBalance,
      policy: policy.config,
      policyVersion: policy.version,
    });
    return { picture, transactions };
  }

  /** Recalculates and stores the current day, week and month, then raises or resolves signals. */
  static async refresh(userId: string): Promise<FinancialPicture> {
    const { picture, transactions } = await this.getPicture(userId);
    const policy = await PolicyService.get('intelligence');
    const drafts = detectSignals(picture, transactions, policy.config);
    const current = new Set(drafts.map((d) => d.dedupeKey));

    await this.saveSnapshots(userId, picture, transactions);

    const existing = await prisma.financialSignal.findMany({ where: { userId } });
    const known = new Set(existing.map((s) => s.dedupeKey));
    const cleared = existing.filter((s) => s.isActive && !current.has(s.dedupeKey)).map((s) => s.id);

    await EventBus.transaction(async (tx) => {
      for (const draft of drafts) {
        const data = { ...draft, evidence: draft.evidence as Prisma.InputJsonValue };
        await tx.financialSignal.upsert({
          where: { userId_dedupeKey: { userId, dedupeKey: draft.dedupeKey } },
          create: { userId, ...data },
          update: { ...data, isActive: true, resolvedAt: null },
        });
        if (known.has(draft.dedupeKey)) continue;
        const { type, severity, title, detail, dedupeKey } = draft;
        await EventBus.publish(tx, {
          type: 'signal.raised',
          userId,
          payload: { type, severity, title, detail, dedupeKey },
        });
      }
      if (cleared.length > 0) {
        await tx.financialSignal.updateMany({
          where: { id: { in: cleared } },
          data: { isActive: false, resolvedAt: picture.asOf },
        });
      }
      await EventBus.publish(tx, {
        type: 'intelligence.updated',
        userId,
        payload: { healthScore: picture.health.score },
      });
    });
    return picture;
  }

  private static async saveSnapshots(userId: string, picture: FinancialPicture, transactions: TxInput[]) {
    const now = picture.asOf;
    const end = new Date(now.getTime() + 1);
    const periods = [
      { period: 'DAILY', periodKey: dayKey(now), from: startOfDay(now) },
      { period: 'WEEKLY', periodKey: weekKey(now), from: startOfWeek(now) },
      { period: 'MONTHLY', periodKey: monthKey(now), from: startOfMonth(now) },
    ];
    for (const { period, periodKey, from } of periods) {
      const flow = cashflow(transactions, from, end);
      const data = {
        income: flow.income,
        expenses: flow.expenses,
        netCashflow: flow.net,
        savingsRate: flow.income > 0 ? Math.max(-999, round2((flow.net / flow.income) * 100)) : 0,
        healthScore: picture.health.score,
        dataSource: picture.dataSource,
        policyVersion: picture.policyVersion,
        metrics: {
          categories: categoryTotals(transactions.filter((t) => t.date >= from && t.date < end)),
          availableBalance: picture.availableBalance,
          emergencyMonths: picture.emergencyMonths,
          confidence: picture.confidence,
        } as unknown as Prisma.InputJsonValue,
      };
      await prisma.financialSnapshot.upsert({
        where: { userId_period_periodKey: { userId, period, periodKey } },
        create: { userId, period, periodKey, ...data },
        update: data,
      });
    }
  }

  static listSnapshots(userId: string, period: string, take = 12) {
    return prisma.financialSnapshot.findMany({
      where: { userId, period },
      orderBy: { periodKey: 'desc' },
      take,
    });
  }

  static listSignals(userId: string) {
    return prisma.financialSignal.findMany({
      where: { userId, isActive: true },
      orderBy: { detectedAt: 'desc' },
    });
  }

  /** Cashflow for each of the last `months` calendar months, oldest first. */
  static monthlyHistory(transactions: TxInput[], months: number, now = new Date()) {
    return Array.from({ length: months }, (_, i) => {
      const from = startOfMonth(now, i - months + 1);
      const to = startOfMonth(now, i - months + 2);
      return { month: monthKey(from), from, ...cashflow(transactions, from, to) };
    });
  }
}
