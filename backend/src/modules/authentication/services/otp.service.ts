import crypto from 'crypto';
import { prisma } from '../../../config/database.js';
import { ENV } from '../../../config/env.js';
import { BadRequestError, ForbiddenError, ServiceUnavailableError, TooManyRequestsError } from '../../../shared/errors/index.js';
import { createLogger } from '../../../shared/utils/logger.js';

const log = createLogger('otp');
const MAX_REQUESTS_PER_HOUR = 10;

export interface SendOtpResult {
  mobileNumber: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
  /** Returned only in sandbox mode, where no SMS is sent. */
  devMockOtp?: string;
  /** True in private testing, where the member already has a code of their own. */
  usesInviteCode?: boolean;
}

export class OtpService {
  private static hashOtp(otp: string, mobileNumber: string): string {
    return crypto.createHmac('sha256', ENV.JWT_SECRET).update(`${mobileNumber}:${otp}`).digest('hex');
  }

  private static matches(otp: string, mobileNumber: string, otpHash: string): boolean {
    if (ENV.SANDBOX_MODE && ENV.OTP_SANDBOX_CODE && otp === ENV.OTP_SANDBOX_CODE) return true;
    return crypto.timingSafeEqual(Buffer.from(this.hashOtp(otp, mobileNumber)), Buffer.from(otpHash));
  }

  /** Normalises an Indian mobile number to +91XXXXXXXXXX. */
  static normalizeMobile(input: string): string {
    const digits = input.replace(/\D/g, '');
    if (digits.length === 10) return `+91${digits}`;
    if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
    throw new BadRequestError('Please provide a valid 10-digit mobile number');
  }

  static async requestOtp(rawMobile: string): Promise<SendOtpResult> {
    const mobileNumber = this.normalizeMobile(rawMobile);
    const inviteCode = ENV.SANDBOX_MODE ? undefined : ENV.INVITED_TESTERS.get(mobileNumber);
    if (!ENV.SANDBOX_MODE && !inviteCode) {
      if (ENV.INVITED_TESTERS.size > 0) {
        throw new ForbiddenError('ONE is in private testing. This number has not been invited yet');
      }
      // No SMS gateway is integrated yet. Failing is safer than pretending a code was sent.
      log.error('OTP requested but no SMS provider is integrated');
      throw new ServiceUnavailableError('SMS verification is not available yet');
    }

    const latest = await prisma.otpVerification.findFirst({
      where: { mobileNumber },
      orderBy: { createdAt: 'desc' },
    });
    if (latest && !latest.isUsed) {
      const elapsed = Math.floor((Date.now() - latest.createdAt.getTime()) / 1000);
      if (elapsed < ENV.OTP_COOLDOWN_SECONDS) {
        throw new TooManyRequestsError(
          `Please wait ${ENV.OTP_COOLDOWN_SECONDS - elapsed} seconds before requesting a new OTP`
        );
      }
    }
    const lastHour = await prisma.otpVerification.count({
      where: { mobileNumber, createdAt: { gte: new Date(Date.now() - 3_600_000) } },
    });
    if (lastHour >= MAX_REQUESTS_PER_HOUR) {
      throw new TooManyRequestsError('Too many OTP requests for this number. Please try again after 1 hour');
    }

    const otp = inviteCode ?? crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    await prisma.$transaction([
      prisma.otpVerification.updateMany({ where: { mobileNumber, isUsed: false }, data: { isUsed: true } }),
      prisma.otpVerification.create({
        data: {
          mobileNumber,
          otpHash: this.hashOtp(otp, mobileNumber),
          maxAttempts: ENV.OTP_MAX_ATTEMPTS,
          expiresAt: new Date(Date.now() + ENV.OTP_EXPIRES_MINUTES * 60_000),
        },
      }),
    ]);

    return {
      mobileNumber,
      expiresInSeconds: ENV.OTP_EXPIRES_MINUTES * 60,
      cooldownSeconds: ENV.OTP_COOLDOWN_SECONDS,
      ...(inviteCode ? { usesInviteCode: true } : { devMockOtp: otp }),
    };
  }

  /** Throws unless `otp` is the active code for this number. A code works once. */
  static async verifyOtp(mobileNumber: string, otp: string): Promise<void> {
    const record = await prisma.otpVerification.findFirst({
      where: { mobileNumber, isUsed: false },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) throw new BadRequestError('No active OTP found. Please request a new verification code');
    if (new Date() > record.expiresAt) throw new BadRequestError('OTP has expired. Please request a new code');

    // Counting the attempt first means parallel guesses cannot get past the limit.
    const attempt = await prisma.otpVerification.updateMany({
      where: { id: record.id, isUsed: false, attempts: { lt: record.maxAttempts } },
      data: { attempts: { increment: 1 } },
    });
    if (attempt.count === 0) {
      throw new BadRequestError('Maximum verification attempts exceeded. Please request a new code');
    }
    if (!this.matches(otp.trim(), mobileNumber, record.otpHash)) {
      const remaining = record.maxAttempts - record.attempts - 1;
      throw new BadRequestError(
        remaining > 0
          ? `Incorrect OTP. ${remaining} attempt(s) remaining`
          : 'Incorrect OTP. Maximum attempts reached. Request a new code'
      );
    }
    const used = await prisma.otpVerification.updateMany({
      where: { id: record.id, isUsed: false },
      data: { isUsed: true },
    });
    if (used.count === 0) throw new BadRequestError('This code was already used. Please request a new one');
  }
}
