import { z } from 'zod';

export const createPostSchema = z.object({
  body: z.object({
    topic: z.enum(['Mindset', 'Goals', 'Community', 'Trips', 'Debt']),
    title: z.string().trim().min(4, 'Title must be at least 4 characters').max(140),
    excerpt: z.string().trim().min(10, 'Story must be at least 10 characters').max(1500),
  }),
});

/** Used for replies to posts and to group threads. */
export const createReplySchema = z.object({
  body: z.object({ content: z.string().trim().min(1, 'Reply cannot be empty').max(600) }),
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
  body: z.object({
    title: z.string().trim().min(3, 'Subject must be at least 3 characters').max(140),
    content: z.string().trim().min(4, 'Message must be at least 4 characters').max(1500),
  }),
});

export type CreatePostInput = z.infer<typeof createPostSchema>['body'];
export type CreateCircleInput = z.infer<typeof createCircleSchema>['body'];
export type ContributeCircleInput = z.infer<typeof contributeCircleSchema>['body'];
export type CreateGroupInput = z.infer<typeof createGroupSchema>['body'];
export type CreateGroupThreadInput = z.infer<typeof createGroupThreadSchema>['body'];
