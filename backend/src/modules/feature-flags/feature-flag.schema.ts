import { z } from 'zod';

export const setFlagSchema = z.object({ body: z.object({ enabled: z.boolean() }) });
