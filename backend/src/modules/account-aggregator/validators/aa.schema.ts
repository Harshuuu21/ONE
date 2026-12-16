import { z } from 'zod';

export const initiateConnectionSchema = z.object({
  body: z.object({ providerId: z.string().min(1, 'Provider is required').max(40) }),
});

export const cancelSessionSchema = z.object({
  body: z.object({ reason: z.string().max(200).optional() }).default({}),
});
