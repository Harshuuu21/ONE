import { randomBytes } from 'node:crypto';
import { prisma } from '../../../config/database.js';
import { NotFoundError } from '../../../shared/errors/index.js';
import { AAProviderFactory } from '../adapters/providers/provider.factory.js';

const SESSION_MINUTES = 15;
const OPEN = ['INITIATED', 'REDIRECTED', 'DISCOVERED'] as const;

export class AAService {
  static async initiate(userId: string, providerId: string) {
    const provider = AAProviderFactory.get(providerId);
    const correlationId = `one_aa_${randomBytes(16).toString('hex')}`;
    const session = await prisma.aaLinkingSession.create({
      data: {
        userId,
        providerId: provider.metadata.id,
        correlationId,
        redirectUrl: provider.gatewayUrl({ correlationId }),
        expiresAt: new Date(Date.now() + SESSION_MINUTES * 60_000),
      },
    });
    return {
      sessionId: session.id,
      correlationId,
      redirectUrl: session.redirectUrl,
      provider: provider.metadata,
      expiresAt: session.expiresAt,
    };
  }

  /** The member's own linking session while it can still be used. */
  static async openSession(userId: string, idOrCorrelationId: string) {
    const session = await prisma.aaLinkingSession.findFirst({
      where: {
        userId,
        OR: [{ id: idOrCorrelationId }, { correlationId: idOrCorrelationId }],
        status: { in: [...OPEN] },
        expiresAt: { gt: new Date() },
      },
    });
    if (!session) throw new NotFoundError('This linking session has ended. Please start again');
    return session;
  }

  static async cancel(userId: string, idOrCorrelationId: string, reason?: string) {
    const session = await this.openSession(userId, idOrCorrelationId);
    const updated = await prisma.aaLinkingSession.update({
      where: { id: session.id },
      data: { status: 'CANCELLED', errorReason: reason ?? 'Declined by the member' },
    });
    return { sessionId: updated.id, status: updated.status };
  }

  static listConnections(userId: string) {
    return prisma.aaConnection.findMany({
      where: { userId },
      include: {
        linkedAccounts: { where: { status: 'LINKED' } },
        consents: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  static async status(userId: string, id: string) {
    const session = await prisma.aaLinkingSession.findFirst({
      where: { userId, OR: [{ id }, { correlationId: id }] },
      include: { aaConnection: { include: { linkedAccounts: { where: { status: 'LINKED' } } } } },
    });
    if (session) {
      const hasExpired = session.expiresAt <= new Date() && OPEN.some((s) => s === session.status);
      return {
        type: 'SESSION' as const,
        status: hasExpired ? 'EXPIRED' : session.status,
        providerId: session.providerId,
        discoveredAccounts: session.discoveredAccounts,
        connection: session.aaConnection,
      };
    }
    const connection = await prisma.aaConnection.findFirst({
      where: { id, userId },
      include: {
        linkedAccounts: { where: { status: 'LINKED' } },
        consents: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!connection) throw new NotFoundError('Connection not found');
    return { type: 'CONNECTION' as const, status: connection.status, connection };
  }
}
