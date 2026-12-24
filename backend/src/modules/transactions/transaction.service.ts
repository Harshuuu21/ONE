import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { NotFoundError } from '../../shared/errors/index.js';
import { startOfMonth } from '../../shared/utils/dates.js';
import { num } from '../../shared/utils/money.js';
import { cashflow, categoryTotals } from '../financial-intelligence/financial-intelligence.engine.js';
import { FinancialIntelligenceService } from '../financial-intelligence/financial-intelligence.service.js';
import { CategorizationService } from '../spending-categorization/services/categorization.service.js';
import { toSpendingCategory } from '../spending-categorization/utils/category.utils.js';
import { CreateTransactionInput, ListTransactionsInput, UpdateTransactionInput } from './transaction.schema.js';

const include = {
  linkedBankAccount: { select: { id: true, bankName: true, accountNumberMasked: true, accountType: true } },
} satisfies Prisma.TransactionInclude;

const serialize = (t: Prisma.TransactionGetPayload<{ include: typeof include }>) => ({
  ...t,
  amount: num(t.amount),
  originalAmount: t.originalAmount == null ? null : num(t.originalAmount),
  confidenceScore: t.confidenceScore == null ? null : num(t.confidenceScore),
});

export class TransactionService {
  static async list(userId: string, filter: ListTransactionsInput) {
    const where: Prisma.TransactionWhereInput = {
      userId,
      type: filter.type,
      category: filter.category,
      paymentMethod: filter.method,
      date: {
        gte: filter.from ? new Date(filter.from) : undefined,
        lte: filter.to ? new Date(filter.to) : undefined,
      },
      OR: filter.search
        ? (['title', 'merchant', 'merchantName', 'note'] as const).map((field) => ({
            [field]: { contains: filter.search, mode: 'insensitive' as const },
          }))
        : undefined,
    };
    const rows = await prisma.transaction.findMany({
      where,
      include,
      orderBy: [{ date: 'desc' }, { id: 'asc' }],
      take: filter.limit,
      skip: filter.offset,
    });
    return rows.map(serialize);
  }

  /** Records a manual entry. A category the member picked always wins over the classifier. */
  static async create(userId: string, input: CreateTransactionInput) {
    const merchantName = input.merchantName ?? input.title;
    const classification = await CategorizationService.classify(userId, {
      amount: input.amount,
      merchantName,
      upiId: input.upiId,
      paymentSource: 'MANUAL',
      isConfirmedPayment: true,
    });
    const isExpense = input.type === 'EXPENSE';
    const chosen = isExpense ? toSpendingCategory(input.category) : input.category;
    const category = chosen ?? (isExpense ? classification.finalCategory : input.type);

    const row = await EventBus.transaction(async (tx) => {
      const created = await tx.transaction.create({
        data: {
          userId,
          title: input.title,
          amount: input.amount,
          category,
          type: input.type,
          source: input.source,
          merchant: merchantName,
          merchantName,
          normalizedMerchantName: classification.normalizedMerchantName,
          merchantId: classification.identifiedMerchantId,
          upiId: input.upiId,
          paymentMethod: input.paymentMethod,
          date: input.date ? new Date(input.date) : new Date(),
          note: input.note,
          ...(isExpense && {
            originalPredictedCategory: classification.predictedCategory,
            confidenceScore: classification.confidenceScore,
            classificationMethod: chosen ? 'USER_CHOSEN' : classification.classificationMethod,
            classificationRecord: {
              create: {
                predictedCategoryId: classification.predictedCategory,
                finalCategoryId: category,
                confidenceScore: classification.confidenceScore,
                classificationMethod: classification.classificationMethod,
                matchedSignals: classification.availableEvidence as unknown as Prisma.InputJsonValue,
                conflictsDetected: classification.conflictsDetected,
              },
            },
          }),
        },
        include,
      });
      await EventBus.publish(tx, {
        type: 'transaction.created',
        userId,
        aggregateId: created.id,
        payload: { type: created.type, category, amount: input.amount },
      });
      return created;
    });
    return serialize(row);
  }

  static async update(userId: string, id: string, input: UpdateTransactionInput) {
    const row = await EventBus.transaction(async (tx) => {
      const current = await tx.transaction.findFirst({ where: { id, userId } });
      if (!current) throw new NotFoundError('Transaction not found');
      const isExpense = (input.type ?? current.type) === 'EXPENSE';
      const category = input.category
        ? (isExpense ? toSpendingCategory(input.category) ?? 'MISCELLANEOUS' : input.category)
        : undefined;
      const updated = await tx.transaction.update({
        where: { id },
        data: {
          ...input,
          category,
          date: input.date ? new Date(input.date) : undefined,
          // A foreign payment is settled once its rupee amount is known
          ...(input.amount && current.originalCurrency && current.status === 'PENDING' && { status: 'COMPLETED' }),
          ...(category && category !== current.category && {
            isManuallyCorrected: true,
            correctionTimestamp: new Date(),
            originalPredictedCategory: current.originalPredictedCategory ?? current.category,
          }),
        },
        include,
      });
      await EventBus.publish(tx, { type: 'transaction.updated', userId, aggregateId: id });
      return updated;
    });
    return serialize(row);
  }

  static async remove(userId: string, id: string) {
    await EventBus.transaction(async (tx) => {
      const { count } = await tx.transaction.deleteMany({ where: { id, userId } });
      if (count === 0) throw new NotFoundError('Transaction not found');
      await EventBus.publish(tx, { type: 'transaction.deleted', userId, aggregateId: id });
    });
    return { id };
  }

  /** Totals for the last twelve months plus the current month. Transfers and unsettled items are left out. */
  static async analytics(userId: string) {
    const transactions = await FinancialIntelligenceService.loadTransactions(userId);
    const summarize = (from: Date) => {
      const to = new Date(Date.now() + 1);
      const flow = cashflow(transactions, from, to);
      const totals = categoryTotals(transactions.filter((t) => t.date >= from && t.date < to));
      return {
        totalIncome: flow.income,
        totalExpense: flow.expenses,
        netSavings: flow.net,
        savingsRate: flow.income > 0 ? Math.round((flow.net / flow.income) * 100) : 0,
        categoryBreakdown: totals.map(({ category, amount, share }) => ({ category, amount, percentage: share })),
      };
    };
    const now = new Date();
    return {
      ...summarize(startOfMonth(now, -12)),
      thisMonth: summarize(startOfMonth(now)),
      transactionsCount: transactions.length,
      isDemo: transactions.some((t) => t.isDemo),
    };
  }
}
