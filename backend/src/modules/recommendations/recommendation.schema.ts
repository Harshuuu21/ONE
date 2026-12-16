import { z } from 'zod';

export const respondSchema = z.object({
  body: z.object({ status: z.enum(['ACCEPTED', 'DISMISSED']) }),
});
