import { z } from 'zod';

const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid date');
const dataType = z.enum(['TRANSACTIONS', 'PROFILE', 'SUMMARY']);

export const requestConsentSchema = z.object({
  body: z.object({
    providerId: z.string().min(1, 'Provider is required').max(40),
    purpose: z.string().max(200).default('101 - Personal financial management and financial analytics'),
    dataTypes: z.array(dataType).min(1).default(['TRANSACTIONS', 'PROFILE', 'SUMMARY']),
    dataRangeFrom: isoDate.optional(),
    dataRangeTo: isoDate.optional(),
    fetchFrequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'ONETIME']).default('DAILY'),
    durationDays: z.number().int().positive().max(730).default(365),
    accountIds: z.array(z.string()).min(1, 'Link a bank account before giving consent'),
  }),
});

export const revokeConsentSchema = z.object({
  body: z.object({ reason: z.string().max(200).optional() }).default({}),
});

export type RequestConsentInput = z.infer<typeof requestConsentSchema>['body'];
