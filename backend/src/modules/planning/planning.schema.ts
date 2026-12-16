import { z } from 'zod';

const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid date');

export const canAffordTripSchema = z.object({
  body: z.object({
    budget: z.number().positive('Budget must be more than zero').max(100_000_000),
    saved: z.number().min(0).optional(),
    startDate: isoDate.optional(),
  }),
});

export const canCreateGoalSchema = z.object({
  body: z.object({
    targetAmount: z.number().positive('Target must be more than zero').max(1_000_000_000),
    currentAmount: z.number().min(0).optional(),
    deadline: isoDate.optional(),
    excludeGoalId: z.string().optional(),
  }),
});

export const canLendMoneySchema = z.object({
  body: z.object({ amount: z.number().positive('Amount must be more than zero').max(10_000_000) }),
});

export type CanAffordTripInput = z.infer<typeof canAffordTripSchema>['body'];
export type CanCreateGoalInput = z.infer<typeof canCreateGoalSchema>['body'];
