import { DeliveryStatus } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { AuditTrail } from '../audit/audit.service.js';
import { ListEventsInput } from './events-admin.schema.js';

export class EventsAdminService {
  static list({ status, take, ...filter }: ListEventsInput) {
    return prisma.domainEvent.findMany({
      where: { ...filter, deliveries: status ? { some: { status } } : undefined },
      include: { deliveries: true },
      orderBy: { createdAt: 'desc' },
      take,
    });
  }

  static async summary() {
    const rows = await prisma.eventDelivery.groupBy({ by: ['status'], _count: true });
    return Object.fromEntries(
      Object.values(DeliveryStatus).map((s) => [s, rows.find((r) => r.status === s)?._count ?? 0])
    );
  }

  /** Puts a dead delivery back in the queue. Handlers are idempotent, so nothing is applied twice. */
  static async replay(adminId: string, deliveryId: string) {
    const delivery = await prisma.eventDelivery.findUnique({ where: { id: deliveryId } });
    if (!delivery) throw new NotFoundError('Delivery not found');
    await EventBus.transaction(async (tx) => {
      const { count } = await tx.eventDelivery.updateMany({
        where: { id: deliveryId, status: 'DEAD' },
        data: { status: 'PENDING', attempts: 0, nextAttemptAt: new Date(), replayedBy: adminId, replayedAt: new Date() },
      });
      if (count === 0) throw new ConflictError('Only a dead delivery can be replayed');
      await AuditTrail.record(
        {
          userId: adminId,
          action: 'EVENT_REPLAYED',
          resource: 'event-delivery',
          resourceId: deliveryId,
          metadata: { handler: delivery.handler, eventId: delivery.eventId },
        },
        tx
      );
    });
    return { id: deliveryId, status: 'PENDING' };
  }
}
