import { z } from 'zod';

export const reportsQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(12).default(6),
});
