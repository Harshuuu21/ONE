import { z } from 'zod';

const amount = z.number().max(1_000_000_000);
const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid date');

/** `target`, `saved` and `monthlyPace` are the names the web app uses for the same fields. */
const fields = {
  title: z.string().trim().min(1, 'Title is required').max(120),
  targetAmount: amount.positive('Target amount must be positive').optional(),
  target: amount.positive().optional(),
  saved: amount.nonnegative().optional(),
  category: z.string().max(40).optional(),
  deadline: isoDate.optional(),
  description: z.string().max(500).optional(),
  monthly: amount.positive().optional(),
  monthlyPace: amount.positive().optional(),
  image: z.string().max(500).optional(),
  tone: z.string().max(160).optional(),
  emoji: z.string().max(16).optional(),
};

export const createGoalSchema = z.object({
  body: z.object({ ...fields, currentAmount: amount.nonnegative().default(0) }),
});

export const updateGoalSchema = z.object({
  body: z.object({
    ...fields,
    title: fields.title.optional(),
    currentAmount: amount.nonnegative().optional(),
    isCompleted: z.boolean().optional(),
  }),
});

export const contributeGoalSchema = z.object({
  body: z.object({
    amount: amount.positive('Contribution amount must be positive'),
    note: z.string().trim().max(160).optional(),
  }),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>['body'];
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>['body'];
export type ContributeGoalInput = z.infer<typeof contributeGoalSchema>['body'];
