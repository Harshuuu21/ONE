import { prisma } from '../../config/database.js';
import { ENV } from '../../config/env.js';
import { BadRequestError, NotFoundError, ServiceUnavailableError } from '../../shared/errors/index.js';
import { num } from '../../shared/utils/money.js';
import { AuditTrail } from '../audit/audit.service.js';
import { CreateMandateInput, VerifyIdentityInput } from './settings.schema.js';

const mask = (value: string) => `${'X'.repeat(value.length - 4)}${value.slice(-4)}`;

const assertSandbox = (service: string) => {
  if (!ENV.SANDBOX_MODE) throw new ServiceUnavailableError(`${service} is not connected to a live provider yet`);
};

/** Identity checks and payment mandates. Both are simulated until a licensed provider is connected. */
export class VerificationService {
  /** Checks the format only. The full number is never stored or logged, just its last four characters. */
  static async verifyIdentity(userId: string, input: VerifyIdentityInput) {
    assertSandbox('Identity verification');
    const data = { maskedValue: mask(input.value), status: 'VERIFIED_SANDBOX', verifiedAt: new Date() };
    const record = await prisma.kycVerification.upsert({
      where: { userId_type: { userId, type: input.type } },
      create: { userId, type: input.type, ...data },
      update: data,
    });
    await AuditTrail.record({ userId, action: 'KYC_CHECKED', resource: 'kyc', resourceId: record.id, metadata: { type: input.type, sandbox: true } });
    return { ...record, isSandbox: true };
  }

  static listIdentity(userId: string) {
    return prisma.kycVerification.findMany({ where: { userId }, orderBy: { type: 'asc' } });
  }

  static async createMandate(userId: string, input: CreateMandateInput) {
    assertSandbox('AutoPay');
    const mandate = await prisma.autopayMandate.create({ data: { userId, ...input } });
    return { ...mandate, maxAmount: num(mandate.maxAmount) };
  }

  static async listMandates(userId: string) {
    const rows = await prisma.autopayMandate.findMany({
      where: { userId, status: { not: 'CANCELLED' } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((m) => ({ ...m, maxAmount: num(m.maxAmount) }));
  }

  /** Activating a mandate replaces any earlier active one. */
  static async confirmMandate(userId: string, id: string) {
    const mandate = await this.findMandate(userId, id);
    if (mandate.status === 'CANCELLED') throw new BadRequestError('This mandate was cancelled');
    const now = new Date();
    const [, active] = await prisma.$transaction([
      prisma.autopayMandate.updateMany({
        where: { userId, status: 'ACTIVE', id: { not: id } },
        data: { status: 'CANCELLED', cancelledAt: now },
      }),
      prisma.autopayMandate.update({
        where: { id },
        data: { status: 'ACTIVE', authorizedAt: mandate.authorizedAt ?? now },
      }),
    ]);
    await AuditTrail.record({ userId, action: 'MANDATE_ACTIVATED', resource: 'mandate', resourceId: id, metadata: { sandbox: true } });
    return { ...active, maxAmount: num(active.maxAmount) };
  }

  static async cancelMandate(userId: string, id: string) {
    await this.findMandate(userId, id);
    await prisma.autopayMandate.update({ where: { id }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
    await AuditTrail.record({ userId, action: 'MANDATE_CANCELLED', resource: 'mandate', resourceId: id });
    return { id, status: 'CANCELLED' };
  }

  private static async findMandate(userId: string, id: string) {
    const mandate = await prisma.autopayMandate.findFirst({ where: { id, userId } });
    if (!mandate) throw new NotFoundError('Mandate not found');
    return mandate;
  }
}
