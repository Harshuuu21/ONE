import { Router } from 'express';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';

const CHECK_TIMEOUT_MS = 2_000;
const router = Router();

/** The process is up. Says nothing about its dependencies. */
router.get('/live', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const databaseIsUp = () =>
  Promise.race([
    prisma.$queryRaw`SELECT 1`.then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), CHECK_TIMEOUT_MS).unref()),
  ]).catch(() => false);

/** The process can serve requests: the database answers and the event dispatcher is running. */
router.get(['/', '/ready'], async (_req, res) => {
  const checks = { database: await databaseIsUp(), events: EventBus.isRunning };
  const isReady = Object.values(checks).every(Boolean);
  res.status(isReady ? 200 : 503).json({
    status: isReady ? 'ok' : 'unavailable',
    checks,
    timestamp: new Date().toISOString(),
  });
});

export default router;
