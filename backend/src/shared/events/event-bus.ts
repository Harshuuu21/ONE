import { randomUUID } from 'node:crypto';
import { DeliveryStatus, Prisma } from '@prisma/client';
import { Db, prisma } from '../../config/database.js';
import { getCorrelationId, runWithContext } from '../context/request-context.js';
import { createLogger } from '../utils/logger.js';
import { DeliveredEvent, DomainEventInput, EventType } from './event-types.js';

const log = createLogger('events');

type Handler = (event: DeliveredEvent) => Promise<void>;

export const MAX_ATTEMPTS = 3;
const BACKOFF_BASE_MS = 1000;
const STALE_PROCESSING_MS = 60_000;
const POLL_INTERVAL_MS = 5_000;
const BATCH_SIZE = 25;

/**
 * Transactional outbox.
 *
 * `publish` writes the event and one delivery row per handler in the caller's transaction,
 * so an event exists if and only if the change it describes was committed. Deliveries run
 * after commit. A handler that fails three times leaves its delivery DEAD (the dead letter
 * queue) until an administrator replays it. Delivery is at-least-once: handlers must be
 * idempotent, which they achieve with dedupe keys.
 */
class EventBusImpl {
  private handlers = new Map<string, { types: Set<EventType>; run: Handler }>();
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<void> | null = null;
  private rerun = false;

  get isRunning() {
    return this.timer !== null;
  }

  on(name: string, types: readonly EventType[], run: Handler) {
    if (this.handlers.has(name)) throw new Error(`Event handler "${name}" is already registered`);
    this.handlers.set(name, { types: new Set(types), run });
  }

  async publish(db: Db, event: DomainEventInput) {
    const handlers = [...this.handlers].filter(([, h]) => h.types.has(event.type)).map(([name]) => name);
    return db.domainEvent.create({
      data: {
        type: event.type,
        userId: event.userId ?? null,
        aggregateId: event.aggregateId ?? null,
        payload: (event.payload ?? {}) as Prisma.InputJsonValue,
        correlationId: getCorrelationId() ?? randomUUID(),
        deliveries: { create: handlers.map((handler) => ({ handler })) },
      },
    });
  }

  /** Runs `fn` in a database transaction and dispatches the events it published once committed. */
  async transaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    options: { timeout?: number } = {}
  ): Promise<T> {
    const result = await prisma.$transaction(fn, { timeout: options.timeout ?? 15_000, maxWait: 10_000 });
    this.kick();
    return result;
  }

  /** Starts dispatching soon, without making the caller wait. */
  kick() {
    if (this.timer) setImmediate(() => void this.drain());
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => void this.drain(), POLL_INTERVAL_MS);
    this.timer.unref();
    void this.drain();
  }

  async stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.running;
  }

  /** Processes every delivery that is due. Concurrent calls share one run. */
  async drain(): Promise<void> {
    if (this.running) {
      this.rerun = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.rerun = false;
        while ((await this.processBatch()) > 0);
      } while (this.rerun);
    })()
      .catch((error: Error) => log.error('Dispatcher stopped early', { error: error.message }))
      .finally(() => {
        this.running = null;
      });
    return this.running;
  }

  private async processBatch(): Promise<number> {
    const now = new Date();
    const due = await prisma.eventDelivery.findMany({
      where: {
        OR: [
          { status: DeliveryStatus.PENDING, nextAttemptAt: { lte: now } },
          { status: DeliveryStatus.PROCESSING, updatedAt: { lt: new Date(now.getTime() - STALE_PROCESSING_MS) } },
        ],
      },
      orderBy: { event: { createdAt: 'asc' } },
      take: BATCH_SIZE,
      include: { event: true },
    });

    let processed = 0;
    for (const delivery of due) {
      // Only one worker can win this update, so a delivery never runs twice at once.
      const claim = await prisma.eventDelivery.updateMany({
        where: { id: delivery.id, status: delivery.status, updatedAt: delivery.updatedAt },
        data: { status: DeliveryStatus.PROCESSING, attempts: { increment: 1 } },
      });
      if (claim.count === 0) continue;
      processed++;
      await this.runDelivery(delivery, delivery.attempts + 1);
    }
    return processed;
  }

  private async runDelivery(
    delivery: Prisma.EventDeliveryGetPayload<{ include: { event: true } }>,
    attempt: number
  ) {
    const { event } = delivery;
    try {
      const handler = this.handlers.get(delivery.handler);
      if (!handler) throw new Error(`No handler named "${delivery.handler}"`);
      await runWithContext({ correlationId: event.correlationId ?? event.id }, () =>
        handler.run({
          id: event.id,
          type: event.type as EventType,
          userId: event.userId,
          aggregateId: event.aggregateId,
          payload: event.payload as Record<string, any>,
          createdAt: event.createdAt,
        })
      );
      await prisma.eventDelivery.updateMany({
        where: { id: delivery.id },
        data: { status: DeliveryStatus.SUCCEEDED, completedAt: new Date(), lastError: null },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const dead = attempt >= MAX_ATTEMPTS;
      await prisma.eventDelivery.updateMany({
        where: { id: delivery.id },
        data: {
          status: dead ? DeliveryStatus.DEAD : DeliveryStatus.PENDING,
          lastError: message.slice(0, 1000),
          nextAttemptAt: new Date(Date.now() + BACKOFF_BASE_MS * 2 ** attempt),
        },
      });
      log[dead ? 'error' : 'warn'](`${delivery.handler} failed on ${event.type}`, { attempt, dead, message });
    }
  }
}

export const EventBus = new EventBusImpl();
