import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { ENV } from '../../config/env.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../../shared/errors/index.js';
import { DAY_MS, startOfMonth } from '../../shared/utils/dates.js';
import { PolicyConfig } from '../policies/policy.registry.js';
import { PolicyService } from '../policies/policy.service.js';
import { CategorizationService } from '../spending-categorization/services/categorization.service.js';
import { betterMethod, Candidate, decide, titleFor, transactionKind } from './capture.engine.js';
import { CapturedPayment, RegisterDeviceInput } from './capture.schema.js';

type Tx = Prisma.TransactionClient;
type Outcome = 'CREATED' | 'MERGED' | 'STATUS_CHANGED' | 'IGNORED' | 'DUPLICATE';

const hash = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
const isForeign = (p: CapturedPayment) => p.currency !== 'INR';

/** Records payments a phone noticed. Several alerts about one payment end up as one transaction. */
export class CaptureService {
  // --- Phones ----------------------------------------------------------------

  /** Gives a phone its own token, which can send payments and nothing else. Registering again replaces it. */
  static async registerDevice(userId: string, { installId, name }: RegisterDeviceInput) {
    const token = `cap_${crypto.randomBytes(32).toString('hex')}`;
    const state = { name, tokenHash: hash(token), revokedAt: null };
    return prisma.$transaction(async (tx) => {
      const { id } = await tx.captureDevice.upsert({
        where: { userId_installId: { userId, installId } },
        create: { userId, installId, ...state },
        update: state,
      });
      // A phone reports for one member at a time
      await tx.captureDevice.updateMany({
        where: { installId, userId: { not: userId }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await EventBus.publish(tx, { type: 'phones.changed', userId });
      return { deviceId: id, token };
    });
  }

  static async authenticate(token: string) {
    const device = await prisma.captureDevice.findUnique({ where: { tokenHash: hash(token) } });
    if (!device || device.revokedAt) throw new UnauthorizedError('This phone is no longer connected');
    await prisma.captureDevice.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } });
    return device.userId;
  }

  /** `id` is the device's id, or the install id when a phone disconnects itself. */
  static async revokeDevice(userId: string, id: string) {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.captureDevice.updateMany({
        where: { OR: [{ id }, { installId: id }], userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (count === 0) throw new NotFoundError('Phone not found');
      await EventBus.publish(tx, { type: 'phones.changed', userId });
    });
    return this.status(userId);
  }

  static async revokeAllDevices(userId: string) {
    await prisma.$transaction(async (tx) => {
      await tx.captureDevice.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await EventBus.publish(tx, { type: 'phones.changed', userId });
    });
  }

  /** What automatic tracking is doing for this member. */
  static async status(userId: string) {
    const own = { userId, isDemo: false };
    const [devices, last, byMethod, needsReview] = await Promise.all([
      prisma.captureDevice.findMany({
        where: { userId, revokedAt: null },
        select: { id: true, name: true, lastSeenAt: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.paymentEvidence.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      prisma.transaction.groupBy({
        by: ['paymentMethod'],
        where: { ...own, date: { gte: startOfMonth(new Date()) } },
        _count: { _all: true },
      }),
      prisma.transaction.findMany({
        where: { ...own, originalCurrency: { not: null }, status: 'PENDING' },
        select: { id: true, title: true, originalAmount: true, originalCurrency: true, date: true },
        orderBy: { date: 'desc' },
      }),
    ]);
    return {
      isPractice: ENV.SANDBOX_MODE,
      devices,
      lastAlertAt: last?.createdAt ?? null,
      thisMonth: byMethod.map((m) => ({ method: m.paymentMethod ?? 'OTHER', count: m._count._all })),
      needsReview: needsReview.map((t) => ({ ...t, originalAmount: Number(t.originalAmount) })),
    };
  }

  // --- Payments --------------------------------------------------------------

  static async ingest(userId: string, payments: CapturedPayment[]) {
    if (!ENV.SANDBOX_MODE && payments.some((p) => p.isTest)) throw new BadRequestError('Test payments are only taken in practice mode');
    const { config } = await PolicyService.get('capture');
    const ordered = [...payments].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
    const results: { eventId: string; outcome: Outcome; transactionId: string | null }[] = [];
    for (const payment of ordered) results.push(await this.ingestOne(userId, payment, config));

    const changed = results.filter((r) => r.outcome !== 'IGNORED' && r.outcome !== 'DUPLICATE').length;
    if (changed > 0) {
      await EventBus.transaction((tx) =>
        EventBus.publish(tx, { type: 'transactions.imported', userId, payload: { count: changed } })
      );
    }
    return { results };
  }

  private static async ingestOne(userId: string, p: CapturedPayment, policy: PolicyConfig<'capture'>) {
    const occurredAt = new Date(p.occurredAt);
    const classification = await CategorizationService.classify(userId, {
      amount: p.amount,
      merchantName: p.merchant,
      upiId: p.upiId,
      paymentSource: p.method === 'CASH' ? 'MANUAL' : p.method.startsWith('UPI') ? 'UPI' : 'NET_BANKING',
      isConfirmedPayment: true,
    });

    return EventBus.transaction(async (tx) => {
      // Alerts for one member are handled one at a time, so two of them cannot both create the payment
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`capture:${userId}`}))`;
      const seen = await tx.paymentEvidence.findUnique({
        where: { userId_eventId: { userId, eventId: p.eventId } },
      });
      if (seen) return { eventId: p.eventId, outcome: 'DUPLICATE' as Outcome, transactionId: seen.transactionId };

      const age = Date.now() - occurredAt.getTime();
      const verdict =
        age > policy.maxAgeDays * DAY_MS || age < -DAY_MS
          ? ({ action: 'IGNORE' } as const)
          : decide(p, await this.candidates(tx, userId, p, policy), policy);

      let outcome: Outcome = 'IGNORED';
      let transactionId: string | null = null;
      switch (verdict.action) {
        case 'CREATE':
          transactionId = await this.create(tx, userId, p, classification);
          outcome = 'CREATED';
          break;
        case 'MERGE':
          await this.enrich(tx, verdict.id, p, classification);
          transactionId = verdict.id;
          outcome = 'MERGED';
          break;
        case 'MARK_TRANSFER':
          await tx.transaction.update({
            where: { id: verdict.id },
            data: { type: 'TRANSFER', category: verdict.category },
          });
          transactionId = verdict.id;
          outcome = 'MERGED';
          break;
        case 'SET_STATUS':
          await tx.transaction.update({ where: { id: verdict.id }, data: { status: verdict.status } });
          transactionId = verdict.id;
          outcome = 'STATUS_CHANGED';
          break;
      }

      await tx.paymentEvidence.create({
        data: {
          userId,
          transactionId,
          eventId: p.eventId,
          channel: p.channel,
          sender: p.sender,
          ref: p.ref,
          outcome,
          occurredAt,
        },
      });
      if (outcome !== 'IGNORED' && !p.isTest) await this.updateBalance(tx, userId, p, transactionId);
      if (outcome === 'CREATED' && isForeign(p)) {
        await EventBus.publish(tx, {
          type: 'payment.needs-review',
          userId,
          aggregateId: transactionId,
          payload: { title: titleFor(p), amount: p.amount, currency: p.currency },
        });
      }
      return { eventId: p.eventId, outcome, transactionId };
    });
  }

  /** Recorded payments of the same size. Made-up ones never mix with real alerts. */
  private static async candidates(
    tx: Tx,
    userId: string,
    p: CapturedPayment,
    policy: PolicyConfig<'capture'>
  ): Promise<Candidate[]> {
    const at = Date.parse(p.occurredAt);
    const reach = policy.referenceDays * DAY_MS;
    const amount = isForeign(p) ? { originalAmount: p.amount, originalCurrency: p.currency } : { amount: p.amount };
    return tx.transaction.findMany({
      where: {
        userId,
        isDemo: Boolean(p.isTest),
        date: { gte: new Date(at - reach), lte: new Date(at + reach) },
        ...amount,
      },
      select: {
        id: true, type: true, category: true, status: true, date: true, merchant: true, accountHint: true,
        evidence: { select: { sender: true, ref: true } },
      },
      orderBy: { date: 'desc' },
      take: 200,
    });
  }

  private static async create(
    tx: Tx,
    userId: string,
    p: CapturedPayment,
    classification: Awaited<ReturnType<typeof CategorizationService.classify>>
  ) {
    const { type, category } = transactionKind(p);
    const isExpense = type === 'EXPENSE';
    const finalCategory = category ?? classification.finalCategory;
    const { id } = await tx.transaction.create({
      data: {
        userId,
        title: titleFor(p),
        // A foreign amount is never converted with a guessed rate; the member or the bank fills it in
        amount: isForeign(p) ? 0 : p.amount,
        originalAmount: isForeign(p) ? p.amount : null,
        originalCurrency: isForeign(p) ? p.currency : null,
        category: finalCategory,
        type,
        source: p.channel,
        transactionRef: p.eventId,
        merchant: p.merchant,
        merchantName: p.merchant,
        normalizedMerchantName: classification.normalizedMerchantName,
        merchantId: classification.identifiedMerchantId,
        upiId: p.upiId,
        paymentMethod: p.method,
        accountHint: p.accountHint,
        isDemo: Boolean(p.isTest),
        status: isForeign(p) || p.status === 'PENDING' ? 'PENDING' : 'COMPLETED',
        date: new Date(p.occurredAt),
        ...(isExpense && {
          originalPredictedCategory: classification.predictedCategory,
          confidenceScore: classification.confidenceScore,
          classificationMethod: classification.classificationMethod,
        }),
      },
    });
    return id;
  }

  /** Adds what this alert knows and the earlier one did not, without undoing the member's own changes. */
  private static async enrich(
    tx: Tx,
    id: string,
    p: CapturedPayment,
    classification: Awaited<ReturnType<typeof CategorizationService.classify>>
  ) {
    const known = await tx.transaction.findUniqueOrThrow({ where: { id } });
    const learnsMerchant = !known.merchant && Boolean(p.merchant);
    const { type, category } = transactionKind(p);
    const isTransfer = type === 'TRANSFER' && known.type !== 'TRANSFER';
    await tx.transaction.update({
      where: { id },
      data: {
        upiId: known.upiId ?? p.upiId,
        accountHint: known.accountHint ?? p.accountHint,
        paymentMethod: betterMethod(known.paymentMethod, p.method),
        ...(known.status === 'PENDING' && p.status === 'COMPLETED' && !known.originalCurrency && { status: 'COMPLETED' }),
        ...(learnsMerchant && {
          title: titleFor(p),
          merchant: p.merchant,
          merchantName: p.merchant,
          normalizedMerchantName: classification.normalizedMerchantName,
          merchantId: classification.identifiedMerchantId,
        }),
        ...(learnsMerchant &&
          known.type === 'EXPENSE' &&
          !known.isManuallyCorrected && {
            category: classification.finalCategory,
            originalPredictedCategory: classification.predictedCategory,
            confidenceScore: classification.confidenceScore,
            classificationMethod: classification.classificationMethod,
          }),
        ...(isTransfer && { type, category: category! }),
      },
    });
  }

  /** Bank alerts often print the balance that is left. The newest one wins. */
  private static async updateBalance(tx: Tx, userId: string, p: CapturedPayment, transactionId: string | null) {
    if (p.balance === undefined || !p.accountHint || !p.bank || p.method === 'CREDIT_CARD') return;
    const balanceAt = new Date(p.occurredAt);
    const known = await tx.account.findFirst({
      where: { userId, accountNumberMasked: { endsWith: p.accountHint } },
    });
    const accountId = known
      ? known.id
      : (
          await tx.account.create({
            data: {
              userId,
              bankName: p.bank,
              accountNumberMasked: `XX${p.accountHint}`,
              balance: p.balance,
              balanceAt,
            },
          })
        ).id;
    if (known && (!known.balanceAt || known.balanceAt <= balanceAt)) {
      await tx.account.update({ where: { id: accountId }, data: { balance: p.balance, balanceAt } });
    }
    if (transactionId) await tx.transaction.update({ where: { id: transactionId }, data: { accountId } });
  }
}
