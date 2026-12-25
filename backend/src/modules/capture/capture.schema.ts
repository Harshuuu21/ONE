import { z } from 'zod';
import { PAYMENT_METHODS } from '../../shared/types/payment-methods.js';

export const registerDeviceSchema = z.object({
  body: z.object({
    installId: z.string().min(8).max(100),
    name: z.string().trim().min(1).max(80),
  }),
});

/** Only the figures read from an alert are sent. The message itself never leaves the phone. */
const paymentSchema = z.object({
  eventId: z.string().min(8).max(100),
  channel: z.enum(['SMS', 'NOTIFICATION', 'WIDGET', 'RECEIPT']),
  sender: z.string().trim().min(1).max(80),
  direction: z.enum(['DEBIT', 'CREDIT']),
  purpose: z
    .enum(['PAYMENT', 'CASH_WITHDRAWAL', 'CASH_DEPOSIT', 'CARD_BILL', 'WALLET_TOPUP', 'REFUND'])
    .default('PAYMENT'),
  status: z.enum(['COMPLETED', 'PENDING', 'FAILED', 'REVERSED']).default('COMPLETED'),
  method: z.enum(PAYMENT_METHODS),
  amount: z.number().positive().max(1_000_000_000),
  currency: z.string().regex(/^[A-Z]{3}$/).default('INR'),
  merchant: z.string().trim().min(1).max(160).optional(),
  upiId: z.string().trim().max(100).optional(),
  ref: z.string().trim().min(4).max(60).optional(),
  accountHint: z.string().regex(/^\d{2,6}$/).optional(),
  bank: z.string().trim().max(60).optional(),
  balance: z.number().min(-1_000_000_000).max(1_000_000_000).optional(),
  /** Made up by the member to try tracking. Taken in sandbox mode only, and stored as sample data. */
  isTest: z.boolean().optional(),
  occurredAt: z.string().datetime(),
});

export const capturePaymentsSchema = z.object({
  body: z.object({ payments: z.array(paymentSchema).min(1).max(50) }),
});

export type RegisterDeviceInput = z.infer<typeof registerDeviceSchema>['body'];
export type CapturedPayment = Omit<z.infer<typeof paymentSchema>, 'channel'> & {
  /** "BANK" is a statement line brought in by an Account Aggregator. */
  channel: z.infer<typeof paymentSchema>['channel'] | 'BANK';
};
