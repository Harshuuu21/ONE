import { z } from 'zod';

const persona = z.enum(['STUDENT', 'WORKING_PROFESSIONAL', 'FREELANCER', 'BUSINESS_OWNER']).optional();

export const initializeDemoDataSchema = z.object({
  body: z.object({ persona, force: z.boolean().default(false) }).default({}),
});

export const resetDemoDataSchema = z.object({
  body: z.object({
    persona,
    confirmReset: z.literal(true, {
      errorMap: () => ({ message: 'confirmReset must be true to regenerate demo data' }),
    }),
  }),
});
