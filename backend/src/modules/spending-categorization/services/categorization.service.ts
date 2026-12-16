import { prisma } from '../../../config/database.js';
import { ORDERED_CATEGORIES } from '../rules/category-rules.js';
import {
  ClassificationResult,
  ExtractedMerchantInfo,
  RawTransactionInput,
  SpendingCategory,
  UserMerchantMappingRecord,
} from '../types/index.js';
import { MerchantNormalizationService } from './merchant-normalization.service.js';
import { TransactionClassificationService } from './transaction-classification.service.js';

type ClassifyInput = Omit<RawTransactionInput, 'userMapping'>;

/** Keys a merchant can be remembered under, most specific first. */
export const merchantKeys = (
  info: Pick<ExtractedMerchantInfo, 'merchantIdentifier' | 'normalizedUpiId' | 'normalizedMerchantName'>
): string[] =>
  [info.merchantIdentifier, info.normalizedUpiId, info.normalizedMerchantName]
    .filter((key): key is string => Boolean(key))
    .map((key) => key.toLowerCase().trim());

export class CategorizationService {
  static listCategories() {
    return ORDERED_CATEGORIES.filter((c) => c.isActive);
  }

  static async classify(userId: string, input: ClassifyInput): Promise<ClassificationResult> {
    return (await this.classifyBatch(userId, [input]))[0];
  }

  /** Classifies payments using the merchant categories this member has already confirmed. */
  static async classifyBatch(userId: string, inputs: ClassifyInput[]): Promise<ClassificationResult[]> {
    const keys = inputs.map((input) => merchantKeys(MerchantNormalizationService.extractAndNormalize(input)));
    const rows = await prisma.userMerchantCorrection.findMany({
      where: { userId, normalizedMerchantKey: { in: keys.flat() } },
    });
    const confirmed = new Map<string, UserMerchantMappingRecord>(
      rows.map((r) => [
        r.normalizedMerchantKey,
        {
          id: r.id,
          userId,
          merchantKey: r.normalizedMerchantKey,
          assignedCategory: r.correctedCategoryId as SpendingCategory,
          confirmationCount: 1,
          lastConfirmedAt: r.updatedAt,
          isAmbiguousPersonalVpa: r.isAmbiguousPersonalVpa,
        },
      ])
    );
    return inputs.map((input, i) => {
      const key = keys[i].find((k) => confirmed.has(k));
      return TransactionClassificationService.classify({
        ...input,
        userMapping: key ? confirmed.get(key) : null,
      });
    });
  }
}
