import { prisma } from '../../../config/database.js';
import { EventBus } from '../../../shared/events/event-bus.js';
import { BadRequestError, NotFoundError } from '../../../shared/errors/index.js';
import { DAY_MS } from '../../../shared/utils/dates.js';
import { num, round2 } from '../../../shared/utils/money.js';
import { MerchantRepository } from '../../spending-categorization/repositories/merchant.repository.js';
import { merchantKeys } from '../../spending-categorization/services/categorization.service.js';
import { SpendingAggregationService } from '../../spending-categorization/spending-aggregation.service.js';
import { SpendingCategory } from '../../spending-categorization/types/index.js';
import {
  isAmbiguousPersonalVpa,
  normalizeText,
  normalizeUpiId,
} from '../../spending-categorization/utils/normalization.utils.js';
import { PeriodQuery, SpendingTransactionsQuery } from '../spending-analytics.schema.js';
import {
  CategoryCorrectionRequest,
  CategoryCorrectionResponse,
  SpendingDistributionResponse,
  SpendingSummaryResponse,
  UserMerchantMappingDto,
} from '../spending-analytics.types.js';
import { calculatePeriodDateRange } from '../utils/date-filter.utils.js';

type Mapping = NonNullable<Awaited<ReturnType<typeof prisma.userMerchantCorrection.findFirst>>>;

const toDto = (m: Mapping): UserMerchantMappingDto => ({
  id: m.id,
  userId: m.userId,
  merchantIdentifier: m.merchantIdentifier ?? undefined,
  merchantKey: m.normalizedMerchantKey,
  assignedCategory: m.correctedCategoryId as SpendingCategory,
  confirmationCount: 1,
  lastConfirmedAt: m.updatedAt.toISOString(),
  isAmbiguousPersonalVpa: m.isAmbiguousPersonalVpa,
});

export class SpendingAnalyticsService {
  static async getDistribution(userId: string, query: PeriodQuery): Promise<SpendingDistributionResponse> {
    const { startDate, endDate } = calculatePeriodDateRange(query.period, query.startDate, query.endDate);
    const rows = await prisma.transaction.findMany({
      where: { userId, date: { gte: startDate, lte: endDate } },
    });
    return SpendingAggregationService.aggregateDistribution(
      rows.map((r) => ({ ...r, amount: num(r.amount), note: r.note ?? undefined })),
      query.period,
      query.startDate,
      query.endDate,
      rows.some((r) => r.isDemo)
    );
  }

  static async getSummary(userId: string, query: PeriodQuery): Promise<SpendingSummaryResponse> {
    const distribution = await this.getDistribution(userId, query);
    const { totalNetSpend, totalIncome } = distribution;
    const top = distribution.categories.reduce((a, b) => (b.netSpend > a.netSpend ? b : a));
    const start = Date.parse(distribution.startDate);
    const end = Math.min(Date.parse(distribution.endDate), Date.now());
    const elapsedDays = Math.max(1, Math.ceil((end - start) / DAY_MS));
    return {
      period: distribution.period,
      startDate: distribution.startDate,
      endDate: distribution.endDate,
      totalSpend: totalNetSpend,
      totalIncome,
      netSavings: round2(totalIncome - totalNetSpend),
      savingsRate:
        totalIncome > 0 ? Math.max(0, Math.round(((totalIncome - totalNetSpend) / totalIncome) * 100)) : 0,
      topCategory:
        top.netSpend > 0
          ? {
              categoryId: top.categoryId,
              displayName: top.displayName,
              amount: top.netSpend,
              percentage: top.percentage,
            }
          : null,
      averageDailySpend: round2(totalNetSpend / elapsedDays),
      eligibleTransactionCount: distribution.totalTransactions,
      isDemo: distribution.isDemo,
    };
  }

  static async getTransactions(userId: string, query: SpendingTransactionsQuery) {
    const { period, category, limit, offset } = query;
    const { startDate, endDate } = calculatePeriodDateRange(period, query.startDate, query.endDate);
    const where = { userId, category, date: { gte: startDate, lte: endDate } };
    const [rows, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: { classificationRecord: true },
        orderBy: [{ date: 'desc' }, { id: 'asc' }],
        take: limit,
        skip: offset,
      }),
      prisma.transaction.count({ where }),
    ]);
    return {
      period,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      category: category ?? null,
      total,
      limit,
      offset,
      transactions: rows.map((r) => ({ ...r, amount: num(r.amount) })),
    };
  }

  /** Changes a transaction's category, keeps the original prediction and can remember the merchant. */
  static async correctCategory(
    userId: string,
    transactionId: string,
    input: CategoryCorrectionRequest
  ): Promise<CategoryCorrectionResponse> {
    return EventBus.transaction(async (tx) => {
      const current = await tx.transaction.findFirst({ where: { id: transactionId, userId } });
      if (!current) throw new NotFoundError('Transaction not found');

      const now = new Date();
      const original = current.originalPredictedCategory ?? current.category;
      await tx.transaction.update({
        where: { id: transactionId },
        data: {
          category: input.newCategory,
          originalPredictedCategory: original,
          isManuallyCorrected: true,
          correctionTimestamp: now,
        },
      });
      const correction = { finalCategoryId: input.newCategory, manuallyCorrected: true, correctedByUserId: userId };
      await tx.transactionClassification.upsert({
        where: { transactionId },
        update: correction,
        create: {
          ...correction,
          transactionId,
          predictedCategoryId: original,
          confidenceScore: current.confidenceScore ?? 0,
          classificationMethod: current.classificationMethod ?? 'USER_CONFIRMED_MAPPING',
        },
      });

      const merchant = current.merchantName ?? current.merchant ?? current.title;
      const [key] = merchantKeys({
        merchantIdentifier: current.merchantId ?? undefined,
        normalizedUpiId: normalizeUpiId(current.upiId).normalized,
        normalizedMerchantName: current.normalizedMerchantName ?? normalizeText(merchant),
      });
      const isPersonal = isAmbiguousPersonalVpa(current.upiId);
      const remember = Boolean(input.rememberMerchantMapping && key && !isPersonal);
      if (remember) {
        await tx.userMerchantCorrection.upsert({
          where: { userId_normalizedMerchantKey: { userId, normalizedMerchantKey: key } },
          update: { correctedCategoryId: input.newCategory, merchantIdentifier: current.merchantId },
          create: {
            userId,
            normalizedMerchantKey: key,
            merchantIdentifier: current.merchantId,
            correctedCategoryId: input.newCategory,
          },
        });
      }
      await EventBus.publish(tx, { type: 'transaction.updated', userId, aggregateId: transactionId });

      let message = 'Category updated.';
      if (remember) message = `Category updated. Future payments to ${merchant} will use it too.`;
      else if (input.rememberMerchantMapping && isPersonal) {
        message = 'Category updated. Payments to a personal UPI ID are not remembered.';
      }
      return {
        transactionId,
        previousCategory: current.category,
        originalPredictedCategory: original,
        finalCategory: input.newCategory,
        isManuallyCorrected: true,
        correctionTimestamp: now.toISOString(),
        merchantMappingCreated: remember,
        merchantIdentifier: current.merchantId ?? current.normalizedMerchantName ?? undefined,
        message,
      };
    });
  }

  static async getMerchant(userId: string, idOrKey: string) {
    const verified =
      MerchantRepository.findVerifiedById(idOrKey) ??
      MerchantRepository.findVerifiedByName(idOrKey)?.merchant ??
      MerchantRepository.findVerifiedByUpi(idOrKey);
    const mapping = await prisma.userMerchantCorrection.findUnique({
      where: { userId_normalizedMerchantKey: { userId, normalizedMerchantKey: idOrKey.toLowerCase().trim() } },
    });
    return {
      identifier: verified?.merchantIdentifier ?? idOrKey,
      name: verified?.originalName ?? idOrKey,
      normalizedName: verified?.normalizedName ?? idOrKey.toLowerCase(),
      defaultCategory: verified?.category ?? 'MISCELLANEOUS',
      isVerified: Boolean(verified),
      userCustomMapping: mapping ? toDto(mapping) : null,
    };
  }

  static async listMappings(userId: string) {
    const rows = await prisma.userMerchantCorrection.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } });
    return rows.map(toDto);
  }

  static async createMapping(
    userId: string,
    input: { merchantKey: string; category: SpendingCategory; merchantIdentifier?: string }
  ) {
    const isUpi = input.merchantKey.includes('@');
    if (isUpi && isAmbiguousPersonalVpa(input.merchantKey)) {
      throw new BadRequestError('A personal UPI ID cannot be remembered as a merchant');
    }
    // Stored the same way the classifier looks it up.
    const key = isUpi ? normalizeUpiId(input.merchantKey).normalized! : normalizeText(input.merchantKey);
    if (!key) throw new BadRequestError('Enter a merchant name or UPI ID');
    const data = { correctedCategoryId: input.category, merchantIdentifier: input.merchantIdentifier };
    const row = await prisma.userMerchantCorrection.upsert({
      where: { userId_normalizedMerchantKey: { userId, normalizedMerchantKey: key } },
      update: data,
      create: { userId, normalizedMerchantKey: key, ...data },
    });
    return toDto(row);
  }

  static async deleteMapping(userId: string, idOrKey: string) {
    const { count } = await prisma.userMerchantCorrection.deleteMany({
      where: { userId, OR: [{ id: idOrKey }, { normalizedMerchantKey: idOrKey.toLowerCase().trim() }] },
    });
    if (count === 0) throw new NotFoundError('Merchant mapping not found');
    return { deleted: true };
  }
}
