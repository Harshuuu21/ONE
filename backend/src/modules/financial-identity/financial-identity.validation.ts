import { OccupationType } from '@prisma/client';
import { z } from 'zod';

const goal = z.object({
  id: z.string().max(60).optional(),
  name: z.string().trim().min(1, 'Goal name is required').max(120),
  targetAmount: z.number().nonnegative().max(1_000_000_000).optional(),
  currentSavings: z.number().nonnegative().max(1_000_000_000).optional(),
  targetDate: z.string().refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Enter a valid date').optional(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  category: z.string().max(40).optional(),
});

const details = {
  occupationDetails: z.string().max(200).optional(),
  incomeSource: z.string().max(100).optional(),
  monthlyIncomeRange: z.string().max(100).optional(),
  monthlyIncomeMin: z.number().nonnegative().optional(),
  monthlyIncomeMax: z.number().nonnegative().optional(),
  incomeFrequency: z.enum(['MONTHLY', 'IRREGULAR', 'WEEKLY', 'ONE_TIME']).optional(),
  incomeStability: z.enum(['HIGH', 'MODERATE', 'VARIABLE']).optional(),
  financialResponsibilities: z.string().max(500).optional(),
};

const occupation = z.nativeEnum(OccupationType);
const goals = z.array(goal).max(20);
const interests = z.array(z.string().max(60)).max(30);

export const updateFinancialProfileSchema = z.object({
  body: z.object({
    ...details,
    occupation: occupation.optional(),
    financialGoals: goals.optional(),
    interests: interests.optional(),
    onboardingStep: z.number().int().min(1).max(5).optional(),
  }),
});

export const completeOnboardingSchema = z.object({
  body: z.object({
    ...details,
    occupation,
    financialGoals: goals.default([]),
    interests: interests.default([]),
  }),
});

export type UpdateFinancialProfileInput = z.infer<typeof updateFinancialProfileSchema>['body'];
export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>['body'];
