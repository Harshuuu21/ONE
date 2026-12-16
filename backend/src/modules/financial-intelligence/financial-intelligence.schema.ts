import { z } from 'zod';

export const snapshotQuerySchema = z.object({
  query: z.object({ period: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).optional() }),
});
