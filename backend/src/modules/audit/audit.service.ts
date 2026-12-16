import { Prisma } from '@prisma/client';
import { Db, prisma } from '../../config/database.js';
import { getCorrelationId } from '../../shared/context/request-context.js';

interface AuditEntry {
  userId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  outcome?: 'SUCCESS' | 'DENIED' | 'FAILURE';
  metadata?: Record<string, unknown>;
}

/** Append-only record of sensitive actions. Nothing in the API updates or deletes these rows. */
export class AuditTrail {
  static record(entry: AuditEntry, db: Db = prisma) {
    return db.auditLog.create({
      data: {
        userId: entry.userId ?? null,
        action: entry.action,
        resource: entry.resource,
        resourceId: entry.resourceId ?? null,
        outcome: entry.outcome ?? 'SUCCESS',
        correlationId: getCorrelationId(),
        metadata: (entry.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  static list(filter: { userId?: string; action?: string }, take = 100) {
    return prisma.auditLog.findMany({
      where: { userId: filter.userId, action: filter.action },
      orderBy: { createdAt: 'desc' },
      take: Math.min(take, 200),
    });
  }
}
