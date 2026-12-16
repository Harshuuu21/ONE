import { z } from 'zod';

const amount = z.number().max(100_000_000);
const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid date');
const tier = z.enum(['BUDGET', 'COMFORT', 'PREMIUM']);
const inOrder = (v: { startDate?: string; endDate?: string }) =>
  !v.startDate || !v.endDate || Date.parse(v.startDate) <= Date.parse(v.endDate);
const ORDER_ERROR = { message: 'The trip must end after it starts', path: ['endDate'] };

const fields = {
  destination: z.string().trim().min(2, 'Destination is required').max(80),
  budget: amount.positive('Budget must be positive'),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  travelersCount: z.number().int().min(1).max(50),
  budgetTier: tier,
};

export const createTripSchema = z.object({
  body: z
    .object({
      ...fields,
      saved: amount.nonnegative().default(0),
      travelersCount: fields.travelersCount.default(1),
      budgetTier: tier.default('COMFORT'),
    })
    .refine(inOrder, ORDER_ERROR),
});

export const updateTripSchema = z.object({
  body: z
    .object(fields)
    .partial()
    .extend({ isCompleted: z.boolean().optional() })
    .refine(inOrder, ORDER_ERROR),
});

export const fundTripSchema = z.object({ body: z.object({ amount: amount.positive('Amount must be positive') }) });

export const tripExpenseSchema = z.object({
  body: z.object({
    label: z.string().trim().min(1).max(40),
    amount: amount.positive('Amount must be positive'),
    note: z.string().trim().max(160).optional(),
  }),
});

export const suggestionsSchema = z.object({
  query: z.object({
    budget: z.coerce.number().positive().optional(),
    days: z.coerce.number().int().min(1).max(60).default(5),
    travelers: z.coerce.number().int().min(1).max(50).default(1),
    tier: tier.default('COMFORT'),
  }),
});

export type CreateTripInput = z.infer<typeof createTripSchema>['body'];
export type UpdateTripInput = z.infer<typeof updateTripSchema>['body'];
export type TripExpenseInput = z.infer<typeof tripExpenseSchema>['body'];
export type SuggestionsInput = z.infer<typeof suggestionsSchema>['query'];
