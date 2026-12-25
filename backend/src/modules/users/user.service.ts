import { prisma } from '../../config/database.js';
import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { AuditTrail } from '../audit/audit.service.js';
import { toAuthUser } from '../authentication/auth.service.js';
import { UpdateUserInput } from './user.schema.js';

export class UserService {
  static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError('User not found');
    return { ...toAuthUser(user), avatarUrl: user.avatarUrl, createdAt: user.createdAt };
  }

  static async updateProfile(userId: string, { acceptTerms, ...input }: UpdateUserInput) {
    if (input.email) {
      const owner = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
      if (owner && owner.id !== userId) throw new ConflictError('That email address is already in use');
    }
    await prisma.user.update({
      where: { id: userId },
      data: { ...input, ...(acceptTerms && { termsAcceptedAt: new Date() }) },
    });
    await AuditTrail.record({
      userId,
      action: 'PROFILE_UPDATED',
      resource: 'user',
      resourceId: userId,
      metadata: { fields: [...Object.keys(input), ...(acceptTerms ? ['termsAcceptedAt'] : [])] },
    });
    return this.getProfile(userId);
  }

  /** Erases the member and everything they own. Refused while money is owed in either direction. */
  static async deleteAccount(userId: string) {
    const openLoans = await prisma.lendingRequest.count({
      where: {
        OR: [{ userId }, { contributions: { some: { lenderId: userId } } }],
        status: { in: ['AGREEMENT_PENDING', 'ACTIVE', 'REPAYMENT', 'DISPUTED', 'DEFAULTED'] },
      },
    });
    if (openLoans > 0) throw new ConflictError('Close your open community loans before deleting your account');
    await prisma.$transaction(async (tx) => {
      await AuditTrail.record({ action: 'ACCOUNT_DELETED', resource: 'user', resourceId: userId }, tx);
      await tx.domainEvent.deleteMany({ where: { userId } });
      await tx.idempotencyRecord.deleteMany({ where: { userId } });
      await tx.passkeyChallenge.deleteMany({ where: { userId } });
      const { mobileNumber } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { mobileNumber: true } });
      if (mobileNumber) {
        await tx.otpVerification.deleteMany({ where: { mobileNumber } });
        await tx.authenticationAuditLog.updateMany({ where: { mobileNumber }, data: { mobileNumber: null, ipAddress: null } });
      }
      await tx.user.delete({ where: { id: userId } });
    });
    return { deleted: true };
  }
}
