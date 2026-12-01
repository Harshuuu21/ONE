import { z } from 'zod';

export const createLendingRequestSchema = z.object({
  body: z.object({
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(140),
    story: z.string().trim().min(10, 'Please share a brief context (at least 10 characters)').max(800).optional(),
    amount: z.number().positive('Amount must be positive').max(500000, 'Maximum community request is ₹5,00,000'),
    termMonths: z.number().int().min(1).max(36).default(3),
    interestRate: z.number().nonnegative().max(24).default(4.5),
  }),
});

export const contributeLendingSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    amount: z.number().positive('Contribution amount must be positive').max(500000),
  }),
});

export const createPostSchema = z.object({
  body: z.object({
    topic: z.enum(['Mindset', 'Goals', 'Community', 'Trips', 'Debt']),
    title: z.string().trim().min(4, 'Title must be at least 4 characters').max(140),
    excerpt: z.string().trim().min(10, 'Story must be at least 10 characters').max(1500),
  }),
});

export const createReplySchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    content: z.string().trim().min(2, 'Reply cannot be empty').max(600),
  }),
});

export const createCircleSchema = z.object({
  body: z.object({
    name: z.string().trim().min(3, 'Circle name must be at least 3 characters').max(80),
    category: z.string().trim().min(2).max(40).default('Savings'),
    description: z.string().trim().min(8, 'Description must be at least 8 characters').max(400),
    sharedGoal: z.string().trim().min(3, 'Shared goal is required').max(120),
    targetAmount: z.number().positive('Target amount must be positive').max(10000000),
  }),
});

export const contributeCircleSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    amount: z.number().positive('Contribution amount must be positive').max(1000000),
    note: z.string().trim().max(160).optional(),
  }),
});

export type CreateLendingRequestInput = z.infer<typeof createLendingRequestSchema>['body'];
export type ContributeLendingInput = z.infer<typeof contributeLendingSchema>['body'];
export type CreatePostInput = z.infer<typeof createPostSchema>['body'];
export type CreateReplyInput = z.infer<typeof createReplySchema>['body'];
export type CreateCircleInput = z.infer<typeof createCircleSchema>['body'];
export type ContributeCircleInput = z.infer<typeof contributeCircleSchema>['body'];
