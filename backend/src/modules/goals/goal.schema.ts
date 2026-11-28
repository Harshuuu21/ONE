import { z } from 'zod';

export const createGoalSchema = z.object({
  body: z.object({
    title: z.string().min(1, 'Title is required'),
    targetAmount: z.number().positive('Target amount must be positive').optional(),
    target: z.number().positive().optional(),
    currentAmount: z.number().nonnegative().optional().default(0),
    saved: z.number().nonnegative().optional(),
    category: z.string().optional().default('General'),
    deadline: z.string().optional(),
    description: z.string().optional(),
    monthly: z.number().positive().optional(),
    monthlyPace: z.number().positive().optional(),
    image: z.string().optional(),
    tone: z.string().optional(),
    emoji: z.string().optional(),
  }),
});

export const updateGoalSchema = z.object({
  body: z.object({
    title: z.string().min(1).optional(),
    targetAmount: z.number().positive().optional(),
    target: z.number().positive().optional(),
    currentAmount: z.number().nonnegative().optional(),
    saved: z.number().nonnegative().optional(),
    category: z.string().optional(),
    deadline: z.string().optional(),
    description: z.string().optional(),
    isCompleted: z.boolean().optional(),
    monthly: z.number().positive().optional(),
    monthlyPace: z.number().positive().optional(),
    image: z.string().optional(),
    tone: z.string().optional(),
    emoji: z.string().optional(),
  }),
});

export const contributeGoalSchema = z.object({
  params: z.object({
    id: z.string(),
  }),
  body: z.object({
    amount: z.number().positive('Contribution amount must be positive'),
  }),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>['body'];
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>['body'];
export type ContributeGoalInput = z.infer<typeof contributeGoalSchema>['body'];
