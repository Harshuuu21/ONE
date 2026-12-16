import { z } from 'zod';

export const updatePreferencesSchema = z.object({
  body: z.object({
    notifications: z
      .object({
        push: z.boolean(),
        email: z.boolean(),
        sms: z.boolean(),
        categories: z.record(z.enum(['FINANCE', 'GOALS', 'TRIPS', 'COMMUNITY', 'LENDING']), z.boolean()),
      })
      .partial()
      .optional(),
    privacy: z
      .object({
        shareAnonymousInsights: z.boolean(),
        showOnLeaderboard: z.boolean(),
        personalisedAssistant: z.boolean(),
      })
      .partial()
      .optional(),
    permissions: z.record(z.string().max(50), z.boolean()).optional(),
  }),
});

export const verifyIdentitySchema = z.object({
  body: z.discriminatedUnion('type', [
    z.object({
      type: z.literal('PAN'),
      value: z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'Enter a valid PAN, for example ABCDE1234F'),
    }),
    z.object({
      type: z.literal('AADHAAR'),
      value: z.string().transform((v) => v.replace(/\s/g, '')).pipe(z.string().regex(/^\d{12}$/, 'Enter the 12-digit Aadhaar number')),
    }),
  ]),
});

export const createMandateSchema = z.object({
  body: z.object({
    provider: z.enum(['upi_autopay', 'emandate']),
    maxAmount: z.number().positive().max(100_000).optional(),
  }),
});

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>['body'];
export type VerifyIdentityInput = z.infer<typeof verifyIdentitySchema>['body'];
export type CreateMandateInput = z.infer<typeof createMandateSchema>['body'];
