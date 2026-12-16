import { z } from 'zod';

const mobileNumber = z
  .string()
  .min(10, 'Mobile number must be at least 10 digits')
  .max(15, 'Mobile number is too long');

export const mobileSchema = z.object({ body: z.object({ mobileNumber }) });

export const verifyOtpSchema = z.object({
  body: z.object({
    mobileNumber,
    otp: z.string().regex(/^\d{6}$/, 'OTP must be exactly 6 digits'),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({ refreshToken: z.string().optional() }).default({}),
});
