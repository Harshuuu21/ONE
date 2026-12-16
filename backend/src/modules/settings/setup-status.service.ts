import { prisma } from '../../config/database.js';
import { ENV } from '../../config/env.js';

/** What a member has actually finished, read from the records themselves. */
export class SetupStatusService {
  /** Ends the guided setup. Steps that were skipped stay visible in the status. */
  static async complete(userId: string) {
    await prisma.user.update({ where: { id: userId }, data: { onboardingStep: 'ACTIVE' } });
    return this.get(userId);
  }

  static async get(userId: string) {
    const [user, identity, linkedAccounts, consents, mandates, passkeys, profile, preference] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      prisma.kycVerification.findMany({ where: { userId }, select: { type: true } }),
      prisma.linkedBankAccount.count({ where: { userId, status: 'LINKED' } }),
      prisma.consent.count({ where: { userId, status: 'APPROVED', validUntil: { gt: new Date() } } }),
      prisma.autopayMandate.count({ where: { userId, status: 'ACTIVE' } }),
      prisma.passkeyCredential.count({ where: { userId } }),
      prisma.financialProfile.findUnique({ where: { userId }, select: { onboardingComplete: true } }),
      prisma.userPreference.findUnique({ where: { userId }, select: { userId: true } }),
    ]);
    const types = new Set(identity.map((i) => i.type));
    return {
      isSandbox: ENV.SANDBOX_MODE,
      mobileVerified: user.isMobileVerified,
      profileComplete: Boolean(user.firstName),
      panVerified: types.has('PAN'),
      aadhaarVerified: types.has('AADHAAR'),
      identityVerified: types.has('PAN') && types.has('AADHAAR'),
      bankLinked: linkedAccounts > 0,
      linkedAccounts,
      consentActive: consents > 0,
      mandateActive: mandates > 0,
      passkeyEnabled: passkeys > 0,
      financialProfileComplete: profile?.onboardingComplete ?? false,
      preferencesSaved: Boolean(preference),
    };
  }
}
