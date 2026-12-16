import { EventBus } from '../../shared/events/event-bus.js';
import { prisma } from '../../config/database.js';
import { BankAccountsService } from './bank-accounts.service.js';

/** Approving a consent brings the bank data in straight away. */
export function registerBankSyncHandlers() {
  EventBus.on('bank.sync', ['consent.approved'], async ({ userId, aggregateId }) => {
    if (!userId || !aggregateId) return;
    // Revoked or replaced before this ran: there is nothing to fetch any more.
    const consent = await prisma.consent.findUnique({ where: { id: aggregateId }, select: { status: true } });
    if (consent?.status === 'APPROVED') await BankAccountsService.sync(userId);
  });
}
