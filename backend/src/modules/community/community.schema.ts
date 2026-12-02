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
    content: z.string().trim().min(1, 'Reply cannot be empty').max(600),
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

export const createGroupSchema = z.object({
  body: z.object({
    name: z.string().trim().min(3, 'Group name must be at least 3 characters').max(80),
    topic: z.enum(['Shopping', 'Hoteling', 'Stocks', 'Travel', 'Tech', 'Housing', 'Lifestyle']),
    description: z.string().trim().min(8, 'Description must be at least 8 characters').max(400),
  }),
});

export const createGroupThreadSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    title: z.string().trim().min(3, 'Subject must be at least 3 characters').max(140),
    content: z.string().trim().min(4, 'Message must be at least 4 characters').max(1500),
  }),
});

export const createGroupThreadReplySchema = z.object({
  params: z.object({
    id: z.string().min(1),
    threadId: z.string().min(1),
  }),
  body: z.object({
    content: z.string().trim().min(1, 'Reply cannot be empty').max(600),
  }),
});

export type CreateLendingRequestInput = z.infer<typeof createLendingRequestSchema>['body'];
export type ContributeLendingInput = z.infer<typeof contributeLendingSchema>['body'];
export type CreatePostInput = z.infer<typeof createPostSchema>['body'];
export type CreateReplyInput = z.infer<typeof createReplySchema>['body'];
export type CreateCircleInput = z.infer<typeof createCircleSchema>['body'];
export type ContributeCircleInput = z.infer<typeof contributeCircleSchema>['body'];
export type CreateGroupInput = z.infer<typeof createGroupSchema>['body'];
export type CreateGroupThreadInput = z.infer<typeof createGroupThreadSchema>['body'];
export type CreateGroupThreadReplyInput = z.infer<typeof createGroupThreadReplySchema>['body'];
