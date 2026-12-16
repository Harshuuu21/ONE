import { LinkedBankAccount, Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors/index.js';
import { num, sum } from '../../shared/utils/money.js';
import { AAProviderFactory } from '../account-aggregator/adapters/providers/provider.factory.js';
import { AAService } from '../account-aggregator/services/aa.service.js';
import { AuditTrail } from '../audit/audit.service.js';
import { DemoDataService } from '../demo-data/demo-data.service.js';
import { LinkAccountsInput } from './bank-accounts.schema.js';

const serialize = <T extends LinkedBankAccount>(account: T) => ({ ...account, balance: num(account.balance) });

/**
 * Linked accounts and their synchronisation. `linked_bank_accounts` holds what the provider
 * returned; `accounts` mirrors the connected ones and is what the financial engines read.
 */
export class BankAccountsService {
  static async discover(userId: string, providerId: string, correlationId?: string) {
    const provider = AAProviderFactory.get(providerId);
    const session = correlationId ? await AAService.openSession(userId, correlationId) : null;
    const [accounts, linked] = await Promise.all([
      provider.discoverAccounts(userId),
      prisma.linkedBankAccount.findMany({ where: { userId, status: 'LINKED' } }),
    ]);
    if (session) {
      await prisma.aaLinkingSession.update({
        where: { id: session.id },
        data: { status: 'DISCOVERED', discoveredAccounts: accounts as unknown as Prisma.InputJsonValue },
      });
    }
    const linkedRefs = new Set(linked.map((a) => a.accountRefNumber));
    return accounts.map((a) => ({ ...a, isAlreadyLinked: linkedRefs.has(a.accountRefNumber) }));
  }

  static async link(userId: string, input: LinkAccountsInput) {
    const provider = AAProviderFactory.get(input.providerId);
    const session = input.correlationId ? await AAService.openSession(userId, input.correlationId) : null;
    const available = await provider.discoverAccounts(userId);
    const wanted = new Set(input.accounts.map((a) => a.accountRefNumber));
    const chosen = available.filter((a) => wanted.has(a.accountRefNumber));
    if (chosen.length !== wanted.size) {
      throw new BadRequestError('One of the selected accounts was not found at your Account Aggregator');
    }

    const accounts = await EventBus.transaction(async (tx) => {
      const { id: providerId, name: providerName } = provider.metadata;
      const connection = await tx.aaConnection.upsert({
        where: { userId_providerId: { userId, providerId } },
        create: { userId, providerId, providerName, status: 'ACTIVE' },
        update: { status: 'ACTIVE' },
      });
      const linked: LinkedBankAccount[] = [];
      for (const { fipId, bankName, accountType, accountNumberMasked, accountRefNumber, balance } of chosen) {
        const state = { aaConnectionId: connection.id, accountRefNumber, balance, status: 'LINKED' as const };
        linked.push(
          await tx.linkedBankAccount.upsert({
            where: { userId_fipId_accountNumberMasked: { userId, fipId, accountNumberMasked } },
            create: { userId, fipId, bankName, accountType, accountNumberMasked, ...state },
            update: state,
          })
        );
        const mirror = { balance, accountType, isConnected: true, aaConnectionId: connection.id };
        await tx.account.upsert({
          where: { userId_bankName_accountNumberMasked: { userId, bankName, accountNumberMasked } },
          create: { userId, bankName, accountNumberMasked, ...mirror },
          update: mirror,
        });
      }
      if (session) {
        await tx.aaLinkingSession.update({
          where: { id: session.id },
          data: { status: 'COMPLETED', aaConnectionId: connection.id },
        });
      }
      await AuditTrail.record(
        {
          userId,
          action: 'BANK_ACCOUNTS_LINKED',
          resource: 'aa-connection',
          resourceId: connection.id,
          metadata: { providerId, count: linked.length },
        },
        tx
      );
      await EventBus.publish(tx, {
        type: 'bank.linked',
        userId,
        aggregateId: connection.id,
        payload: { count: linked.length, banks: [...new Set(linked.map((a) => a.bankName))] },
      });
      return linked;
    });
    return { linkedCount: accounts.length, accounts: accounts.map(serialize) };
  }

  static async list(userId: string) {
    const rows = await prisma.linkedBankAccount.findMany({
      where: { userId, status: 'LINKED' },
      include: { aaConnection: { select: { id: true, providerId: true, providerName: true, status: true } } },
      orderBy: { linkedAt: 'asc' },
    });
    const accounts = rows.map(serialize);
    return { totalBalance: sum(accounts.map((a) => a.balance)), accountsCount: accounts.length, accounts };
  }

  static async delink(userId: string, id: string) {
    const account = await EventBus.transaction(async (tx) => {
      const current = await tx.linkedBankAccount.findFirst({ where: { id, userId, status: 'LINKED' } });
      if (!current) throw new NotFoundError('Linked account not found');
      const { bankName, accountNumberMasked } = current;
      const updated = await tx.linkedBankAccount.update({ where: { id }, data: { status: 'DELINKED' } });
      await tx.account.updateMany({
        where: { userId, bankName, accountNumberMasked },
        data: { isConnected: false },
      });
      await AuditTrail.record(
        { userId, action: 'BANK_ACCOUNT_DELINKED', resource: 'linked-account', resourceId: id },
        tx
      );
      await EventBus.publish(tx, { type: 'bank.delinked', userId, aggregateId: id, payload: { bankName } });
      return updated;
    });
    return { delinkedAccount: serialize(account) };
  }

  /**
   * Brings in bank transactions. Refused without an approved consent that covers the
   * accounts. In the sandbox the transactions are the member's labelled demo history.
   */
  static async sync(userId: string) {
    const consent = await prisma.consent.findFirst({
      where: { userId, status: 'APPROVED', validUntil: { gt: new Date() } },
      orderBy: { grantedAt: 'desc' },
    });
    if (!consent) throw new ForbiddenError('An active consent is needed before ONE can read your bank data');

    const covered = (consent.accounts as string[] | null) ?? [];
    const accounts = await prisma.linkedBankAccount.findMany({
      where: { userId, status: 'LINKED', id: { in: covered } },
      include: { aaConnection: true },
      orderBy: { linkedAt: 'asc' },
    });
    if (accounts.length === 0) throw new BadRequestError('Your consent does not cover any linked account');

    // Throws when a provider cannot be used any more
    accounts.forEach((a) => AAProviderFactory.get(a.aaConnection?.providerId ?? ''));
    await DemoDataService.initialize(userId);

    const syncedAt = new Date();
    const imported = await EventBus.transaction(async (tx) => {
      const count = await DemoDataService.attachToAccount(tx, userId, accounts[0].id);
      await tx.linkedBankAccount.updateMany({
        where: { id: { in: accounts.map((a) => a.id) } },
        data: { lastSyncedAt: syncedAt },
      });
      await tx.consentEvent.create({
        data: { consentId: consent.id, eventType: 'FETCHED', actor: 'SYSTEM', payload: { accounts: accounts.length } },
      });
      await EventBus.publish(tx, { type: 'transactions.imported', userId, payload: { count } });
      return count;
    });
    return { accounts: accounts.length, imported, lastSyncedAt: syncedAt };
  }
}
