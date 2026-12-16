import { z } from 'zod';

export const publishPolicySchema = z.object({
  body: z.object({
    config: z.record(z.any()),
    changeNote: z.string().trim().min(5, 'Describe why the policy is changing').max(500),
  }),
});
