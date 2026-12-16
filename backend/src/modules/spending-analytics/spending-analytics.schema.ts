import { z } from 'zod';
import { spendingCategorySchema } from '../spending-categorization/validators/categorization.schema.js';

const period = z.enum(['THIS_WEEK', 'THIS_MONTH', 'LAST_MONTH', 'LAST_3_MONTHS', 'THIS_YEAR', 'CUSTOM']);
const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid date');

const periodFields = {
  period: period.default('THIS_MONTH'),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
};

export const periodQuerySchema = z.object(periodFields);

export const spendingTransactionsQuerySchema = z.object({
  ...periodFields,
  category: spendingCategorySchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const regenerateDemoSchema = z.object({
  body: z.object({ period: period.default('THIS_MONTH') }).default({}),
});

export const categoryCorrectionSchema = z.object({
  body: z.object({
    newCategory: spendingCategorySchema,
    rememberMerchantMapping: z.boolean().default(false),
  }),
});

export const createMerchantMappingSchema = z.object({
  body: z.object({
    merchantKey: z.string().trim().min(2, 'Merchant must be at least 2 characters').max(160),
    category: spendingCategorySchema,
    merchantIdentifier: z.string().max(100).optional(),
  }),
});

export type PeriodQuery = z.infer<typeof periodQuerySchema>;
export type SpendingTransactionsQuery = z.infer<typeof spendingTransactionsQuerySchema>;
