import { randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors/index.js';
import { DAY_MS } from '../../shared/utils/dates.js';
import { AAProviderFactory } from '../account-aggregator/adapters/providers/provider.factory.js';
import { AuditTrail } from '../audit/audit.service.js';
import { RequestConsentInput } from './consent.schema.js';

const DEFAULT_HISTORY_DAYS = 180;
const include = {
  events: { orderBy: { createdAt: 'desc' } },
  aaConnection: { select: { id: true, providerId: true, providerName: true } },
} satisfies Prisma.ConsentInclude;

type Tx = Prisma.TransactionClient;

export class ConsentService {
  static async request(userId: string, input: RequestConsentInput) {
    const provider = AAProviderFactory.get(input.providerId);
    const { id: providerId, name: providerName } = provider.metadata;
    const accounts = await prisma.linkedBankAccount.findMany({
      where: { userId, status: 'LINKED', id: { in: input.accountIds }, aaConnection: { providerId } },
    });
    if (accounts.length !== new Set(input.accountIds).size) {
      throw new BadRequestError('Choose from your own linked accounts');
    }
    const now = Date.now();
    const consent = await prisma.consent.create({
      data: {
        userId,
        aaConnectionId: accounts[0].aaConnectionId,
        consentHandle: `${providerId}_${randomBytes(12).toString('hex')}`,
        purpose: input.purpose,
        dataTypes: input.dataTypes,
        fetchFrequency: input.fetchFrequency,
        dataRangeFrom: new Date(input.dataRangeFrom ?? now - DEFAULT_HISTORY_DAYS * DAY_MS),
        dataRangeTo: new Date(input.dataRangeTo ?? now),
        validUntil: new Date(now + input.durationDays * DAY_MS),
        accounts: accounts.map((a) => a.id),
        metadata: { providerId, providerName, durationDays: input.durationDays },
        events: { create: { eventType: 'REQUESTED', actor: 'USER', reason: 'Requested in ONE' } },
      },
    });
    return {
      consentId: consent.id,
      consentHandle: consent.consentHandle,
      status: consent.status,
      redirectUrl: provider.gatewayUrl({ handle: consent.consentHandle }),
      validUntil: consent.validUntil,
    };
  }

  /**
   * Approves or rejects a pending consent. Only the sandbox decides inside ONE; with a licensed
   * provider this must come from its signed notification instead.
   */
  static decide(userId: string, idOrHandle: string, approve: boolean) {
    return EventBus.transaction(async (tx) => {
      const current = await this.find(tx, userId, idOrHandle);
      const { providerId } = current.metadata as { providerId: string };
      if (!AAProviderFactory.get(providerId).metadata.isSandbox) {
        throw new ForbiddenError('This consent has to be approved with your Account Aggregator');
      }
      const claimed = await tx.consent.updateMany({
        where: { id: current.id, status: 'PENDING' },
        data: approve
          ? {
              status: 'APPROVED',
              grantedAt: new Date(),
              consentId: `SANDBOX_${randomBytes(8).toString('hex').toUpperCase()}`,
            }
          : { status: 'REJECTED' },
      });
      if (claimed.count === 0) throw new ConflictError('This consent was already decided');
      await tx.consentEvent.create({
        data: {
          consentId: current.id,
          eventType: approve ? 'APPROVED' : 'REJECTED',
          actor: 'USER',
          reason: approve ? 'Approved in the sandbox' : 'Declined in the sandbox',
        },
      });
      if (approve) {
        const older = await tx.consent.findMany({
          where: { userId, status: 'APPROVED', id: { not: current.id } },
          select: { id: true },
        });
        for (const { id } of older) await this.close(tx, id, 'Replaced by a newer consent');
        await EventBus.publish(tx, { type: 'consent.approved', userId, aggregateId: current.id });
      }
      await AuditTrail.record(
        {
          userId,
          action: approve ? 'CONSENT_APPROVED' : 'CONSENT_REJECTED',
          resource: 'consent',
          resourceId: current.id,
          metadata: { providerId },
        },
        tx
      );
      return this.find(tx, userId, current.id);
    });
  }

  static async list(userId: string) {
    await this.expireOverdue(userId);
    return prisma.consent.findMany({ where: { userId }, include, orderBy: { createdAt: 'desc' } });
  }

  static async get(userId: string, idOrHandle: string) {
    await this.expireOverdue(userId);
    return this.find(prisma, userId, idOrHandle);
  }

  /** Stops every further bank data fetch made under this consent. */
  static revoke(userId: string, id: string, reason?: string) {
    return EventBus.transaction(async (tx) => {
      const current = await this.find(tx, userId, id);
      if (current.status === 'REVOKED') return current;
      if (current.status !== 'APPROVED') throw new ConflictError('Only an active consent can be revoked');
      await this.close(tx, current.id, reason ?? 'Revoked by the member');
      await AuditTrail.record(
        { userId, action: 'CONSENT_REVOKED', resource: 'consent', resourceId: current.id },
        tx
      );
      await EventBus.publish(tx, { type: 'consent.revoked', userId, aggregateId: current.id });
      return this.find(tx, userId, current.id);
    });
  }

  private static async close(tx: Tx, id: string, reason: string) {
    await tx.consent.update({ where: { id }, data: { status: 'REVOKED', revokedAt: new Date() } });
    await tx.consentEvent.create({ data: { consentId: id, eventType: 'REVOKED', actor: 'USER', reason } });
  }

  private static async expireOverdue(userId: string) {
    const overdue = await prisma.consent.findMany({
      where: { userId, status: 'APPROVED', validUntil: { lte: new Date() } },
      select: { id: true },
    });
    for (const { id } of overdue) {
      await prisma.consent.update({
        where: { id },
        data: { status: 'EXPIRED', events: { create: { eventType: 'EXPIRED', actor: 'SYSTEM' } } },
      });
    }
  }

  private static async find(db: Tx, userId: string, idOrHandle: string) {
    const consent = await db.consent.findFirst({
      where: { userId, OR: [{ id: idOrHandle }, { consentHandle: idOrHandle }] },
      include,
    });
    if (!consent) throw new NotFoundError('Consent not found');
    return consent;
  }
}
