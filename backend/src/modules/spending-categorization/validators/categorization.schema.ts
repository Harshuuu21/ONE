import { z } from 'zod';
import { SPENDING_CATEGORIES } from '../rules/category-rules.js';
import { SpendingCategory } from '../types/index.js';

export const spendingCategorySchema = z.enum(
  Object.keys(SPENDING_CATEGORIES) as [SpendingCategory, ...SpendingCategory[]]
);

const payment = z.object({
  transactionId: z.string().optional(),
  amount: z.number().positive('Amount must be positive'),
  merchantName: z.string().max(200).optional(),
  upiHolderName: z.string().max(200).optional(),
  upiId: z.string().max(100).optional(),
  merchantId: z.string().max(100).optional(),
  mcc: z.union([z.string(), z.number()]).optional(),
  bankDescription: z.string().max(500).optional(),
  transactionRef: z.string().max(100).optional(),
  paymentSource: z.enum(['UPI', 'CARD', 'NET_BANKING', 'ACCOUNT_AGGREGATOR', 'MANUAL']).optional(),
  isConfirmedPayment: z.boolean().default(true),
});

export const classifySchema = z.object({ body: payment });

export const batchClassifySchema = z.object({
  body: z.object({ transactions: z.array(payment).min(1).max(200) }),
});

export const overrideCategorySchema = z.object({
  body: z.object({
    transactionId: z.string().min(1, 'Transaction ID is required'),
    category: spendingCategorySchema,
    remember: z.boolean().default(false),
  }),
});
