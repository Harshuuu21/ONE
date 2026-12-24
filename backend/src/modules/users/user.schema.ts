import { z } from 'zod';

/** Role and reputation are never editable here; the server decides them. */
export const updateUserSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1, 'First name is required').max(60).optional(),
    lastName: z.string().trim().max(60).optional(),
    nickname: z.string().trim().min(3, 'Use at least 3 characters').max(30).nullable().optional(),
    /** Confirms the terms, the privacy policy and being 18 or older. It cannot be taken back here. */
    acceptTerms: z.literal(true).optional(),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(160).optional(),
  }),
});

export const deleteUserSchema = z.object({
  body: z.object({
    confirm: z.literal('DELETE', { errorMap: () => ({ message: 'Type DELETE to confirm' }) }),
  }),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>['body'];
