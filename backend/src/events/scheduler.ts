import { prisma } from '../config/database.js';
import { createLogger } from '../shared/utils/logger.js';
import { dayKey } from '../shared/utils/dates.js';
import { FinancialIntelligenceService } from '../modules/financial-intelligence/financial-intelligence.service.js';
import { LendingService } from '../modules/lending/lending.service.js';

const log = createLogger('scheduler');
const INTERVAL_MS = 60 * 60 * 1000;

/** Gives every active member a snapshot for today, so trends have no gaps. */
async function refreshDailySnapshots(now = new Date()) {
  const members = await prisma.user.findMany({
    where: {
      isDemo: false,
      transactions: { some: {} },
      financialSnapshots: { none: { period: 'DAILY', periodKey: dayKey(now) } },
    },
    select: { id: true },
  });
  for (const { id } of members) {
    await FinancialIntelligenceService.refresh(id).catch((error: Error) =>
      log.error('Daily refresh failed', { userId: id, error: error.message })
    );
  }
}

/** Runs the recurring jobs. Each one is safe to run twice, so a restart never does harm. */
export async function runScheduledJobs() {
  await LendingService.processOverdue();
  await refreshDailySnapshots();
}

let timer: NodeJS.Timeout | null = null;

export function startScheduler() {
  const tick = () =>
    void runScheduledJobs().catch((error: Error) => log.error('Scheduled jobs failed', { error: error.message }));
  timer = setInterval(tick, INTERVAL_MS);
  timer.unref();
  tick();
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}
