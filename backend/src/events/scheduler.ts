import { prisma } from '../config/database.js';
import { createLogger } from '../shared/utils/logger.js';
import { DAY_MS, dayKey } from '../shared/utils/dates.js';
import { FinancialIntelligenceService } from '../modules/financial-intelligence/financial-intelligence.service.js';
import { BankAccountsService } from '../modules/bank-accounts/bank-accounts.service.js';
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

/**
 * Fetches linked accounts once a day. Alerts cover the minutes in between, and Account
 * Aggregator rules limit how often a consent may be used.
 */
async function syncBanksDaily(now = new Date()) {
  const due = await prisma.user.findMany({
    where: {
      consents: { some: { status: 'APPROVED', validUntil: { gt: now } } },
      linkedBankAccounts: {
        some: { status: 'LINKED', OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: new Date(now.getTime() - DAY_MS) } }] },
      },
    },
    select: { id: true },
  });
  for (const { id } of due) {
    await BankAccountsService.sync(id).catch((error: Error) =>
      log.error('Daily bank sync failed', { userId: id, error: error.message })
    );
  }
}

/** Removes what is no longer needed. Login records stay 180 days, so misuse can be looked into. */
export async function clearOldRecords(now = new Date()) {
  const before = (days: number) => new Date(now.getTime() - days * DAY_MS);
  await prisma.otpVerification.deleteMany({ where: { expiresAt: { lt: before(1) } } });
  await prisma.passkeyChallenge.deleteMany({ where: { expiresAt: { lt: before(1) } } });
  await prisma.idempotencyRecord.deleteMany({ where: { createdAt: { lt: before(7) } } });
  await prisma.userSession.deleteMany({
    where: { OR: [{ expiresAt: { lt: before(30) } }, { isRevoked: true, updatedAt: { lt: before(30) } }] },
  });
  await prisma.authenticationAuditLog.deleteMany({ where: { createdAt: { lt: before(180) } } });
}

/** Runs the recurring jobs. Each one is safe to run twice, so a restart never does harm. */
export async function runScheduledJobs() {
  await clearOldRecords();
  await LendingService.processOverdue();
  await syncBanksDaily();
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
