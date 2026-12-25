import { User } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { OtpService } from './services/otp.service.js';
import { SessionService } from './services/session.service.js';
import { AuditService } from './services/audit.service.js';

/** The user fields the client may see after signing in. */
export const toAuthUser = (user: User) => ({
  id: user.id,
  mobileNumber: user.mobileNumber,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  role: user.role,
  isMobileVerified: user.isMobileVerified,
  onboardingStep: user.onboardingStep,
  reputationScore: user.reputationScore,
  reputationTitle: user.reputationTitle,
  nickname: user.nickname,
  termsAcceptedAt: user.termsAcceptedAt,
});

export class AuthenticationService {
  static async requestOtp(rawMobile: string, ipAddress?: string, userAgent?: string) {
    const client = { ipAddress, userAgent };
    // Always recorded in one form, so deleting an account finds every record of its number
    const mobileNumber = OtpService.normalizeMobile(rawMobile);
    try {
      const result = await OtpService.requestOtp(mobileNumber);
      await AuditService.logEvent({
        mobileNumber,
        event: 'OTP_REQUESTED',
        status: 'SUCCESS',
        ...client,
      });
      return result;
    } catch (error) {
      await AuditService.logEvent({
        mobileNumber,
        event: 'OTP_REQUEST_FAILED',
        status: 'FAILURE',
        metadata: { error: (error as Error).message },
        ...client,
      });
      throw error;
    }
  }

  /** Verifies the code, then signs the member in, creating the account on first use. */
  static async verifyOtp(rawMobile: string, otp: string, ipAddress?: string, userAgent?: string) {
    const client = { ipAddress, userAgent };
    const mobileNumber = OtpService.normalizeMobile(rawMobile);
    try {
      await OtpService.verifyOtp(mobileNumber, otp);
    } catch (error) {
      await AuditService.logEvent({
        mobileNumber,
        event: 'OTP_VERIFY_FAILED',
        status: 'FAILURE',
        metadata: { error: (error as Error).message },
        ...client,
      });
      throw error;
    }

    const existing = await prisma.user.findUnique({ where: { mobileNumber } });
    const isNewUser = !existing;
    const user = existing
      ? await prisma.user.update({ where: { id: existing.id }, data: { isMobileVerified: true } })
      : await EventBus.transaction(async (tx) => {
          const created = await tx.user.create({
            data: { mobileNumber, isMobileVerified: true, onboardingStep: 'ONBOARDING_PENDING' },
          });
          await EventBus.publish(tx, { type: 'user.registered', userId: created.id, aggregateId: created.id });
          return created;
        });

    const tokens = await SessionService.createSession(user.id, user.role, ipAddress, userAgent);
    const hasPasskey = (await prisma.passkeyCredential.count({ where: { userId: user.id } })) > 0;
    const isOnboarding = user.onboardingStep === 'ONBOARDING_PENDING';
    const nextStep = isOnboarding ? 'AA_ONBOARDING' : hasPasskey ? 'DASHBOARD' : 'PASSKEY_REGISTRATION';

    await AuditService.logEvent({
      userId: user.id,
      mobileNumber,
      event: 'OTP_VERIFIED',
      status: 'SUCCESS',
      metadata: { isNewUser, hasPasskey, nextStep },
      ...client,
    });
    return { user: toAuthUser(user), isNewUser, hasPasskey, nextStep, tokens };
  }

  /** Tells the sign-in screen whether to offer a passkey. Reveals nothing else about the account. */
  static async identifyUser(rawMobile: string) {
    const mobileNumber = OtpService.normalizeMobile(rawMobile);
    const user = await prisma.user.findUnique({
      where: { mobileNumber },
      select: { _count: { select: { passkeys: true } } },
    });
    return { exists: !!user, hasPasskey: !!user && user._count.passkeys > 0, mobileNumber };
  }
}
