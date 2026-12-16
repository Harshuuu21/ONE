import { z } from 'zod';

export const discoverAccountsSchema = z.object({
  body: z.object({
    providerId: z.string().min(1).max(40).default('SAHAMATI_MOCK'),
    /** Linking session id or correlation id. */
    correlationId: z.string().max(100).optional(),
  }),
});

/** Only references are accepted. Names, types and balances always come from the provider. */
export const linkAccountsSchema = z.object({
  body: z.object({
    providerId: z.string().min(1, 'Provider is required').max(40),
    correlationId: z.string().max(100).optional(),
    accounts: z
      .array(z.object({ accountRefNumber: z.string().min(1).max(100) }))
      .min(1, 'Please select at least one account to link')
      .max(20),
  }),
});

export type LinkAccountsInput = z.infer<typeof linkAccountsSchema>['body'];
