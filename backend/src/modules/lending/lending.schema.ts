import { z } from 'zod';

const amount = z.number().positive('Amount must be more than zero').max(10_000_000);

export const createRequestSchema = z.object({
  body: z.object({
    reason: z.string().trim().min(3, 'Give a reason of at least 3 characters').max(140),
    story: z.string().trim().min(10, 'Share a little more context (at least 10 characters)').max(800).optional(),
    amount,
    termMonths: z.number().int().min(1).max(60).default(3),
  }),
});

export const contributeSchema = z.object({ body: z.object({ amount }) });

export const repaySchema = z.object({
  body: z.object({ idempotencyKey: z.string().regex(/^[\w:-]{8,100}$/, 'Send a unique idempotencyKey of 8 to 100 characters') }),
});

export const disputeSchema = z.object({
  body: z.object({ reason: z.string().trim().min(10, 'Describe the problem in at least 10 characters').max(500) }),
});

export const resolveDisputeSchema = z.object({
  body: z.object({
    outcome: z.enum(['RESUME', 'DEFAULT']),
    note: z.string().trim().min(5, 'Add a short note about the outcome').max(500),
  }),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>['body'];
export type ResolveDisputeInput = z.infer<typeof resolveDisputeSchema>['body'];
