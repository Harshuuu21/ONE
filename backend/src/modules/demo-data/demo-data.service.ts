import { OccupationType, Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { ENV } from '../../config/env.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { ServiceUnavailableError } from '../../shared/errors/index.js';
import { num, round2, sum } from '../../shared/utils/money.js';
import { AAProviderFactory } from '../account-aggregator/adapters/providers/provider.factory.js';
import { monthsUntil } from '../planning/planning.service.js';
import { DemoDataGenerator } from './demo-data.generator.js';
import {
  DemoDataStatusResponse,
  DemoDataSummaryResponse,
  GeneratedCommunity,
  GeneratedGoal,
  GeneratedLoan,
  GeneratedTransaction,
  UserPersona,
} from './demo-data.types.js';

type Tx = Prisma.TransactionClient;

const PERSONA_BY_OCCUPATION: Partial<Record<OccupationType, UserPersona>> = {
  STUDENT: 'STUDENT',
  FREELANCER: 'FREELANCER',
  BUSINESS_OWNER: 'BUSINESS_OWNER',
  ENTREPRENEUR: 'BUSINESS_OWNER',
};

/**
 * Simulated financial history for trying the app without a bank. Every row is stored with
 * `isDemo: true`, and nothing here ever edits or deletes a row the member created.
 */
export class DemoDataService {
  /** Creates the demo dataset once. With `force` it is replaced by a new one. */
  static async initialize(
    userId: string,
    options: { persona?: UserPersona; force?: boolean } = {}
  ): Promise<DemoDataSummaryResponse> {
    this.assertSandbox();
    await EventBus.transaction(
      async (tx) => {
        await this.lock(tx, userId);
        const existing = await tx.demoDataProfile.findUnique({ where: { userId } });
        if (existing?.status === 'COMPLETED' && !options.force) return;

        const persona = options.persona ?? existing?.persona ?? (await this.personaFor(tx, userId));
        const data = DemoDataGenerator.generateDataSet(userId, persona);
        const accountId = await this.attachedAccountId(tx, userId);
        await this.clear(tx, userId);
        await this.saveTransactions(tx, userId, data.transactions);
        await this.saveGoals(tx, data.goals);
        await this.saveLoans(tx, data.loans);
        await this.saveCommunities(tx, data.communities);

        const profile = {
          persona,
          status: 'COMPLETED' as const,
          generatorVersion: data.generatorVersion,
          generatedAt: data.generatedAt,
          initialBalance: data.initialBalance,
          closingBalance: data.closingBalance,
          totalIncome: data.totalIncome,
          totalExpenses: data.totalExpenses,
        };
        await tx.demoDataProfile.upsert({ where: { userId }, create: { userId, ...profile }, update: profile });
        if (accountId) await this.attachToAccount(tx, userId, accountId);
        await EventBus.publish(tx, { type: 'demo-data.initialized', userId, payload: { persona } });
      },
      { timeout: 30_000 }
    );
    return (await this.getSummary(userId))!;
  }

  /** Replaces the demo transactions only. */
  static async regenerateTransactions(userId: string) {
    await this.replacePart(userId, async (tx, persona) => {
      const data = DemoDataGenerator.generateDataSet(userId, persona);
      const accountId = await this.attachedAccountId(tx, userId);
      await tx.transaction.deleteMany({ where: { userId, isDemo: true } });
      await this.saveTransactions(tx, userId, data.transactions);
      await tx.demoDataProfile.update({
        where: { userId },
        data: {
          generatedAt: data.generatedAt,
          initialBalance: data.initialBalance,
          closingBalance: data.closingBalance,
          totalIncome: data.totalIncome,
          totalExpenses: data.totalExpenses,
        },
      });
      if (accountId) await this.attachToAccount(tx, userId, accountId);
    });
  }

  /**
   * Treats the demo history as the statement of one linked sandbox account, whose balance then
   * matches its transactions.
   */
  static async attachToAccount(tx: Tx, userId: string, accountId: string): Promise<number> {
    const { closingBalance } = await tx.demoDataProfile.findUniqueOrThrow({ where: { userId } });
    const { count } = await tx.transaction.updateMany({
      where: { userId, isDemo: true },
      data: { linkedBankAccountId: accountId },
    });
    await this.setBalance(tx, accountId, num(closingBalance));
    return count;
  }

  /** Puts the account back to the balance its sandbox bank reports, once the demo history is gone. */
  private static async detachFromAccount(tx: Tx, userId: string, accountId: string) {
    const account = await tx.linkedBankAccount.findUniqueOrThrow({
      where: { id: accountId },
      include: { aaConnection: true },
    });
    const reported = await AAProviderFactory.get(account.aaConnection?.providerId ?? '').discoverAccounts(userId);
    const match = reported.find((a) => a.accountRefNumber === account.accountRefNumber);
    if (match) await this.setBalance(tx, accountId, match.balance);
  }

  private static async setBalance(tx: Tx, accountId: string, balance: number) {
    const { userId, bankName, accountNumberMasked } = await tx.linkedBankAccount.update({
      where: { id: accountId },
      data: { balance },
    });
    await tx.account.updateMany({ where: { userId, bankName, accountNumberMasked }, data: { balance } });
  }

  private static async attachedAccountId(tx: Tx, userId: string) {
    const row = await tx.transaction.findFirst({
      where: { userId, isDemo: true, linkedBankAccount: { status: 'LINKED' } },
      select: { linkedBankAccountId: true },
    });
    return row?.linkedBankAccountId;
  }

  /** Replaces the demo goals only. */
  static async regenerateGoals(userId: string) {
    await this.replacePart(userId, async (tx, persona) => {
      await tx.goal.deleteMany({ where: { userId, isDemo: true } });
      await this.saveGoals(tx, DemoDataGenerator.generateDataSet(userId, persona).goals);
    });
  }

  static async remove(userId: string) {
    await EventBus.transaction(async (tx) => {
      await this.lock(tx, userId);
      const accountId = await this.attachedAccountId(tx, userId);
      await this.clear(tx, userId);
      if (accountId) await this.detachFromAccount(tx, userId, accountId);
      await tx.demoDataProfile.deleteMany({ where: { userId } });
      await EventBus.publish(tx, { type: 'transactions.imported', userId, payload: { count: 0 } });
    });
    return { removed: true };
  }

  static async getStatus(userId: string): Promise<DemoDataStatusResponse> {
    const profile = await prisma.demoDataProfile.findUnique({ where: { userId } });
    if (profile?.status !== 'COMPLETED') return { isInitialized: false, status: 'NOT_INITIALIZED' };
    const where = { userId, isDemo: true };
    const [transactions, goals, loans, communities] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.goal.count({ where }),
      prisma.loan.count({ where }),
      prisma.community.count({ where }),
    ]);
    return {
      isInitialized: true,
      status: 'COMPLETED',
      persona: profile.persona,
      generatedAt: profile.generatedAt.toISOString(),
      generatorVersion: profile.generatorVersion,
      recordCounts: { transactions, goals, loans, communities },
    };
  }

  /** Null until demo data has been created. */
  static async getSummary(userId: string): Promise<DemoDataSummaryResponse | null> {
    const profile = await prisma.demoDataProfile.findUnique({ where: { userId } });
    if (profile?.status !== 'COMPLETED') return null;

    const where = { userId, isDemo: true };
    const [transactionRows, goalRows, loanRows, communityRows] = await Promise.all([
      prisma.transaction.findMany({ where, orderBy: { date: 'desc' } }),
      prisma.goal.findMany({ where, orderBy: { createdAt: 'desc' } }),
      prisma.loan.findMany({ where, include: { repayments: { orderBy: { installmentNumber: 'asc' } } } }),
      prisma.community.findMany({ where, include: { contributions: { orderBy: { date: 'desc' } } } }),
    ]);

    const transactions = transactionRows.map((t) => ({
      ...t,
      transactionRef: t.transactionRef ?? t.id,
      merchant: t.merchant ?? t.title,
      amount: num(t.amount),
      note: t.note ?? undefined,
    })) as GeneratedTransaction[];
    const goals = goalRows.map((g) => ({
      ...g,
      description: g.description ?? '',
      targetAmount: num(g.targetAmount),
      currentAmount: num(g.currentAmount),
      progressPercentage: round2((num(g.currentAmount) / num(g.targetAmount)) * 100),
    })) as unknown as GeneratedGoal[];
    const loans = loanRows.map((l) => ({
      ...l,
      principal: num(l.principal),
      interestRate: num(l.interestRate),
      monthlyEmi: num(l.monthlyEmi),
      outstandingBalance: num(l.outstandingBalance),
      repayments: l.repayments.map((r) => ({
        ...r,
        amount: num(r.amount),
        principalComponent: num(r.principalComponent),
        interestComponent: num(r.interestComponent),
        remainingBalance: num(r.remainingBalance),
      })),
    })) as unknown as GeneratedLoan[];
    const communities = communityRows.map((c) => ({
      ...c,
      targetAmount: num(c.targetAmount),
      totalContributions: num(c.totalContributions),
      progress: num(c.progress),
      contributions: c.contributions.map((x) => ({ ...x, amount: num(x.amount) })),
    })) as unknown as GeneratedCommunity[];

    const completed = transactions.filter((t) => t.status === 'COMPLETED');
    const activeLoans = loans.filter((l) => l.status === 'ACTIVE');
    const income = num(profile.totalIncome);
    const expenses = num(profile.totalExpenses);
    const net = round2(income - expenses);
    return {
      persona: profile.persona,
      status: 'COMPLETED',
      generatedAt: profile.generatedAt.toISOString(),
      generatorVersion: profile.generatorVersion,
      financials: {
        initialBalance: num(profile.initialBalance),
        closingBalance: num(profile.closingBalance),
        totalIncome: income,
        totalExpenses: expenses,
        netSavings: net,
        savingsRatePercentage: income > 0 ? round2(Math.max(0, (net / income) * 100)) : 0,
      },
      metrics: {
        transactionsCount: transactions.length,
        completedTransactionsCount: completed.length,
        goalsCount: goals.length,
        activeLoansCount: activeLoans.length,
        totalLoanDebt: sum(activeLoans.map((l) => l.outstandingBalance)),
        monthlyEmiTotal: sum(activeLoans.map((l) => l.monthlyEmi)),
        communitiesCount: communities.length,
      },
      topCategories: this.topCategories(completed),
      goals,
      loans,
      communities,
      recentTransactions: transactions.slice(0, 15),
    };
  }

  private static topCategories(transactions: GeneratedTransaction[]) {
    const totals = new Map<string, number>();
    for (const t of transactions) {
      if (t.type === 'EXPENSE') totals.set(t.category, (totals.get(t.category) ?? 0) + t.amount);
    }
    const all = [...totals.values()].reduce((a, b) => a + b, 0);
    return [...totals]
      .map(([category, spent]) => ({
        category,
        totalSpent: round2(spent),
        percentage: round2((spent / all) * 100),
      }))
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }

  private static assertSandbox() {
    if (!ENV.SANDBOX_MODE) throw new ServiceUnavailableError('Demo data is only available in sandbox mode');
  }

  /** Makes concurrent demo changes for one member wait for each other. */
  private static lock(tx: Tx, userId: string) {
    return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`demo-data:${userId}`}))`;
  }

  private static async replacePart(userId: string, replace: (tx: Tx, persona: UserPersona) => Promise<void>) {
    this.assertSandbox();
    const isReady = (await this.getStatus(userId)).isInitialized;
    if (!isReady) {
      await this.initialize(userId);
      return;
    }
    await EventBus.transaction(
      async (tx) => {
        await this.lock(tx, userId);
        const profile = await tx.demoDataProfile.findUniqueOrThrow({ where: { userId } });
        await replace(tx, profile.persona);
        await EventBus.publish(tx, { type: 'demo-data.initialized', userId, payload: { persona: profile.persona } });
      },
      { timeout: 30_000 }
    );
  }

  private static async personaFor(tx: Tx, userId: string): Promise<UserPersona> {
    const profile = await tx.financialProfile.findUnique({ where: { userId }, select: { occupation: true } });
    return (profile && PERSONA_BY_OCCUPATION[profile.occupation]) ?? 'WORKING_PROFESSIONAL';
  }

  private static async clear(tx: Tx, userId: string) {
    const where = { userId, isDemo: true };
    await tx.transaction.deleteMany({ where });
    await tx.goal.deleteMany({ where });
    await tx.loan.deleteMany({ where });
    await tx.community.deleteMany({ where });
  }

  private static async saveTransactions(tx: Tx, userId: string, transactions: GeneratedTransaction[]) {
    await tx.transaction.createMany({
      data: transactions.map((t) => ({ ...t, merchantName: t.merchant, source: 'DEMO' })),
    });
  }

  private static async saveGoals(tx: Tx, goals: GeneratedGoal[]) {
    // No contribution rows: demo savings are not part of the member's own balance.
    await tx.goal.createMany({
      data: goals.map(({ progressPercentage: _progress, ...g }) => ({
        ...g,
        isCompleted: g.status === 'COMPLETED',
        monthlyTarget: Math.ceil((g.targetAmount - g.currentAmount) / monthsUntil(g.deadline, 12)),
      })),
    });
  }

  private static async saveLoans(tx: Tx, loans: GeneratedLoan[]) {
    await tx.loan.createMany({ data: loans.map(({ repayments: _repayments, ...loan }) => loan) });
    await tx.loanRepayment.createMany({ data: loans.flatMap((l) => l.repayments) });
  }

  private static async saveCommunities(tx: Tx, communities: GeneratedCommunity[]) {
    await tx.community.createMany({
      data: communities.map(({ contributions: _contributions, ...c }) => ({
        ...c,
        membersSnapshot: c.membersSnapshot as unknown as Prisma.InputJsonValue,
        isPublic: false, // Simulated circles are only shown to the member they were made for
      })),
    });
    await tx.communityContribution.createMany({ data: communities.flatMap((c) => c.contributions) });
  }
}
