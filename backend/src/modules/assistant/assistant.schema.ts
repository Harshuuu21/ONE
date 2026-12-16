import { z } from 'zod';

export const sendMessageSchema = z.object({
  body: z.object({ content: z.string().trim().min(1, 'Type a question').max(1000) }),
});
