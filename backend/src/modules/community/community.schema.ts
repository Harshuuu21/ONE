import { z } from 'zod';

export const createPostSchema = z.object({
  body: z.object({
    topic: z.enum(['Mindset', 'Goals', 'Community', 'Trips', 'Debt']),
    title: z.string().trim().min(4, 'Title must be at least 4 characters').max(140),
    excerpt: z.string().trim().min(10, 'Story must be at least 10 characters').max(1500),
  }),
});

/** Used for replies to posts and to circle threads. */
export const createReplySchema = z.object({
  body: z.object({ content: z.string().trim().min(1, 'Reply cannot be empty').max(600) }),
});

/** Topics people discuss in circles. ONE is about money, and share tips are left out on purpose. */
export const CIRCLE_TOPICS = [
  'Everyday saving',
  'First salary',
  'Clearing debt',
  'Home',
  'Budget travel',
  'Students',
  'Freelancers',
  'Family',
] as const;

export const createCircleSchema = z.object({
  body: z.object({
    name: z.string().trim().min(3, 'Circle name must be at least 3 characters').max(80),
    topic: z.enum(CIRCLE_TOPICS),
    description: z.string().trim().min(8, 'Description must be at least 8 characters').max(400),
  }),
});

export const createCircleThreadSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3, 'Subject must be at least 3 characters').max(140),
    content: z.string().trim().min(4, 'Message must be at least 4 characters').max(1500),
  }),
});

export const REPORT_REASONS = ['SCAM', 'HARASSMENT', 'HATE', 'SEXUAL', 'PRIVATE_INFO', 'INVESTMENT_TIP', 'SPAM', 'OTHER'] as const;

export const reportSchema = z.object({
  body: z.object({
    targetType: z.enum(['POST', 'REPLY', 'CIRCLE', 'MEMBER']),
    targetId: z.string().min(1).max(100),
    reason: z.enum(REPORT_REASONS),
    details: z.string().trim().max(500).optional(),
  }),
});

export const resolveReportSchema = z.object({
  body: z.object({ action: z.enum(['REMOVE', 'DISMISS']) }),
});

export type CreatePostInput = z.infer<typeof createPostSchema>['body'];
export type CreateCircleInput = z.infer<typeof createCircleSchema>['body'];
export type CreateCircleThreadInput = z.infer<typeof createCircleThreadSchema>['body'];
export type ReportInput = z.infer<typeof reportSchema>['body'];
