import { z } from 'zod';
import { hasContactDetails } from './contact-details.js';

const NO_CONTACTS = 'For everyone\'s safety, leave out phone numbers, UPI IDs, emails and links';
const publicText = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max).refine((text) => !hasContactDetails(text), NO_CONTACTS);

export const createPostSchema = z.object({
  body: z.object({
    topic: z.enum(['Mindset', 'Goals', 'Community', 'Trips', 'Debt']),
    title: publicText(4, 140, 'Title must be at least 4 characters'),
    excerpt: publicText(10, 1500, 'Story must be at least 10 characters'),
  }),
});

/** Used for replies to posts and to circle threads. */
export const createReplySchema = z.object({
  body: z.object({ content: publicText(1, 600, 'Reply cannot be empty') }),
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
    name: publicText(3, 80, 'Circle name must be at least 3 characters'),
    topic: z.enum(CIRCLE_TOPICS),
    description: publicText(8, 400, 'Description must be at least 8 characters'),
  }),
});

export const createCircleThreadSchema = z.object({
  body: z.object({
    title: publicText(3, 140, 'Subject must be at least 3 characters'),
    content: publicText(4, 1500, 'Message must be at least 4 characters'),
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
