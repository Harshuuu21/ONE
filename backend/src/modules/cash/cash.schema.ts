import { z } from 'zod';

export const countCashSchema = z.object({
  body: z.object({ amount: z.number().min(0, 'Enter zero or more').max(10_000_000) }),
});
