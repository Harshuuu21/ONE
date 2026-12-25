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
  /** Returned only in sandbox mode or with a test code, where no SMS is sent. */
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
    const testCode = ENV.SANDBOX_MODE || inviteCode ? '' : ENV.TEST_LOGIN_CODE;
    if (!ENV.SANDBOX_MODE && !inviteCode && !testCode) {
      if (ENV.INVITED_TESTERS.size > 0) {
        throw new ForbiddenError('ONE is in private testing. This number has not been invited yet');
      }
      // No SMS gateway is integrated yet. Failing is safer than pretending a code was sent.
      log.error('OTP requested but no SMS provider is integrated');
      throw new ServiceUnavailableError('SMS verification is not available yet');
    }

    // The test code is the same every time and shown on screen, so there is nothing to wait for
    const cooldownSeconds = testCode ? 0 : ENV.OTP_COOLDOWN_SECONDS;
    const latest = await prisma.otpVerification.findFirst({
      where: { mobileNumber },
      orderBy: { createdAt: 'desc' },
    });
    if (latest && !latest.isUsed) {
      const elapsed = Math.floor((Date.now() - latest.createdAt.getTime()) / 1000);
      if (elapsed < cooldownSeconds) {
        throw new TooManyRequestsError(
          `Please wait ${cooldownSeconds - elapsed} seconds before asking for a new code`
        );
      }
    }
    const lastHour = await prisma.otpVerification.count({
      where: { mobileNumber, createdAt: { gte: new Date(Date.now() - 3_600_000) } },
    });
    if (!testCode && lastHour >= MAX_REQUESTS_PER_HOUR) {
      throw new TooManyRequestsError('Too many codes were asked for with this number. Please try again after 1 hour');
    }

    const otp = inviteCode || testCode || crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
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
      cooldownSeconds,
      ...(inviteCode ? { usesInviteCode: true } : { devMockOtp: otp }),
    };
  }

  /** Throws unless `otp` is the active code for this number. A code works once. */
  static async verifyOtp(mobileNumber: string, otp: string): Promise<void> {
    const record = await prisma.otpVerification.findFirst({
      where: { mobileNumber, isUsed: false },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) throw new BadRequestError('This code cannot be used any more. Please ask for a new one');
    if (new Date() > record.expiresAt) throw new BadRequestError('This code is too old. Please ask for a new one');

    // Counting the attempt first means parallel guesses cannot get past the limit.
    const attempt = await prisma.otpVerification.updateMany({
      where: { id: record.id, isUsed: false, attempts: { lt: record.maxAttempts } },
      data: { attempts: { increment: 1 } },
    });
    if (attempt.count === 0) {
      throw new BadRequestError('Too many wrong tries. Please ask for a new code');
    }
    if (!this.matches(otp.trim(), mobileNumber, record.otpHash)) {
      const remaining = record.maxAttempts - record.attempts - 1;
      throw new BadRequestError(
        remaining > 0
          ? `That code is not right. ${remaining} ${remaining === 1 ? 'try' : 'tries'} left`
          : 'That code is not right, and that was the last try. Please ask for a new code'
      );
    }
    const used = await prisma.otpVerification.updateMany({
      where: { id: record.id, isUsed: false },
      data: { isUsed: true },
    });
    if (used.count === 0) throw new BadRequestError('This code was already used. Please ask for a new one');
  }
}
