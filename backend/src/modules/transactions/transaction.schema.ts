import { z } from 'zod';
import { PAYMENT_METHODS } from '../../shared/types/payment-methods.js';

const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid date');
const type = z.enum(['INCOME', 'EXPENSE', 'TRANSFER']);

const fields = {
  title: z.string().trim().min(1, 'Title is required').max(160),
  amount: z.number().positive('Amount must be positive').max(1_000_000_000),
  category: z.string().trim().min(1).max(40),
  type,
  date: isoDate,
  note: z.string().trim().max(300),
  paymentMethod: z.enum(PAYMENT_METHODS),
};

export const createTransactionSchema = z.object({
  body: z.object({
    title: fields.title,
    amount: fields.amount,
    category: fields.category.optional(),
    type: type.default('EXPENSE'),
    date: isoDate.optional(),
    note: fields.note.optional(),
    merchantName: z.string().trim().max(160).optional(),
    upiId: z.string().trim().max(100).optional(),
    paymentMethod: fields.paymentMethod.optional(),
    /** RECEIPT when the figures were read from a photo. */
    source: z.enum(['MANUAL', 'RECEIPT']).default('MANUAL'),
  }),
});

export const updateTransactionSchema = z.object({ body: z.object(fields).partial() });

export const listTransactionsSchema = z.object({
  query: z.object({
    type: type.optional(),
    category: z.string().optional(),
    method: z.enum(PAYMENT_METHODS).optional(),
    search: z.string().max(100).optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
    offset: z.coerce.number().int().min(0).default(0),
  }),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>['body'];
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>['body'];
export type ListTransactionsInput = z.infer<typeof listTransactionsSchema>['query'];
