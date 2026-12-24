import { LendingStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError, PolicyDeniedError } from '../../shared/errors/index.js';
import { DAY_MS, daysBetween, startOfDay } from '../../shared/utils/dates.js';
import { inr, num, round2, splitProportionally, sum } from '../../shared/utils/money.js';
import { createLogger } from '../../shared/utils/logger.js';
import { displayName } from '../../shared/utils/display-name.js';
import { AuditTrail } from '../audit/audit.service.js';
import { FeatureFlagService } from '../feature-flags/feature-flag.service.js';
import { SetupStatusService } from '../settings/setup-status.service.js';
import { FinancialIntelligenceService } from '../financial-intelligence/financial-intelligence.service.js';
import { PlanningService } from '../planning/planning.service.js';
import { PolicyService } from '../policies/policy.service.js';
import {
  BorrowerFacts,
  LendingDecision,
  buildSchedule,
  canTransition,
  eligibilityFailures,
  evaluateRisk,
  latePenalty,
} from './lending.engine.js';
import { CreateRequestInput, ResolveDisputeInput } from './lending.schema.js';

const log = createLogger('lending');

type Tx = Prisma.TransactionClient;
type Request = Prisma.LendingRequestGetPayload<object>;

const OPEN: LendingStatus[] = [
  'REQUESTED', 'ELIGIBILITY_CHECK', 'RISK_EVALUATION', 'MATCHING', 'AGREEMENT_PENDING', 'ACTIVE', 'REPAYMENT', 'DISPUTED', 'DEFAULTED',
];
const REPAYABLE: LendingStatus[] = ['ACTIVE', 'REPAYMENT', 'DEFAULTED'];
const CLOSED_UNFUNDED: LendingStatus[] = ['CANCELLED', 'REJECTED'];

const include = {
  user: { select: { firstName: true, lastName: true, nickname: true, avatarUrl: true, isDemo: true, reputationScore: true, reputationTitle: true } },
  contributions: true,
  agreement: true,
  installments: { orderBy: { number: 'asc' as const } },
} satisfies Prisma.LendingRequestInclude;

type FullRequest = Prisma.LendingRequestGetPayload<{ include: typeof include }>;

/** Shape shared by the community pool and the lending endpoints. */
function serialize(r: FullRequest, viewerId: string) {
  const amount = num(r.amount);
  const funded = num(r.fundedAmount);
  const isOwnRequest = r.userId === viewerId;
  const mine = r.contributions.filter((c) => c.lenderId === viewerId);
  const next = r.installments.find((i) => i.status !== 'PAID');
  return {
    id: r.id,
    userId: r.userId,
    name: displayName(r.user),
    avatar: r.user.avatarUrl,
    reputation: r.user.reputationScore,
    reputationTitle: r.user.reputationTitle,
    amount,
    funded,
    reason: r.reason,
    story: r.story ?? '',
    termMonths: r.termMonths,
    interestRate: num(r.interestRate),
    backers: new Set(r.contributions.map((c) => c.lenderId)).size,
    status: funded >= amount ? 'FUNDED' : 'PENDING',
    stage: r.status,
    isOwnRequest,
    isDemo: r.isDemo,
    isSandbox: r.isSandbox,
    myContribution: sum(mine.map((c) => num(c.amount))),
    myRepaid: sum(mine.map((c) => num(c.repaidAmount))),
    createdAt: r.createdAt,
    // Risk details and the repayment plan are private to the borrower and lenders.
    ...(isOwnRequest || mine.length > 0
      ? {
          riskBand: r.riskBand,
          agreement: r.agreement && {
            emi: num(r.agreement.emi),
            totalRepayable: num(r.agreement.totalRepayable),
            terms: r.agreement.terms,
            acceptedAt: r.agreement.acceptedAt,
          },
          installments: r.installments.map((i) => ({
            id: i.id,
            number: i.number,
            dueDate: i.dueDate,
            amount: num(i.amount),
            penalty: num(i.penalty),
            status: i.status,
            paidAt: i.paidAt,
          })),
          nextInstallment: next ? { number: next.number, dueDate: next.dueDate, amount: num(next.amount) } : null,
        }
      : {}),
    ...(isOwnRequest ? { decision: r.decision } : {}),
  };
}

export type LendingRequestView = ReturnType<typeof serialize>;

export class LendingService {
  // --- Reading -------------------------------------------------------------

  /** Requests looking for backers, plus everything the viewer borrowed or backed. */
  static async listPool(viewerId: string): Promise<LendingRequestView[]> {
    const rows = await prisma.lendingRequest.findMany({
      where: {
        OR: [
          { status: 'MATCHING' },
          { userId: viewerId, status: { notIn: CLOSED_UNFUNDED } },
          { contributions: { some: { lenderId: viewerId } }, status: { notIn: CLOSED_UNFUNDED } },
        ],
      },
      include,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((r) => serialize(r, viewerId));
  }

  static async get(viewerId: string, id: string) {
    const row = await prisma.lendingRequest.findUnique({
      where: { id },
      include: { ...include, events: { orderBy: { createdAt: 'asc' } } },
    });
    if (!row) throw new NotFoundError('Lending request not found');
    const isParty = row.userId === viewerId || row.contributions.some((c) => c.lenderId === viewerId);
    if (!isParty && row.status !== 'MATCHING') throw new NotFoundError('Lending request not found');
    return {
      ...serialize(row, viewerId),
      history: isParty
        ? row.events.map((e) => ({ from: e.fromStatus, to: e.toStatus, reason: e.reason, at: e.createdAt }))
        : [],
    };
  }

  static async summary(userId: string) {
    const backed = await prisma.lendingContribution.findMany({
      where: { lenderId: userId, request: { status: { notIn: CLOSED_UNFUNDED } } },
      include: { request: { select: { userId: true, status: true } } },
    });
    const repayments = await prisma.lendingRepayment.groupBy({
      by: ['onTime'],
      where: { request: { contributions: { some: { lenderId: userId } } } },
      _count: true,
    });
    const total = repayments.reduce((a, r) => a + r._count, 0);
    const onTime = repayments.find((r) => r.onTime)?._count ?? 0;
    const active = backed.filter((b) => b.request.status !== 'COMPLETED');
    return {
      trustCircle: new Set(backed.map((b) => b.request.userId)).size,
      activelyBacking: new Set(active.map((b) => b.requestId)).size,
      totalBacked: sum(backed.map((b) => num(b.amount))),
      onTimeRate: total === 0 ? null : Math.round((onTime / total) * 100),
    };
  }

  // --- Requesting ----------------------------------------------------------

  private static async borrowerFacts(userId: string): Promise<BorrowerFacts> {
    const [user, setup, openRequests, requestsToday, defaults, repayments, { picture }] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { reputationScore: true } }),
      SetupStatusService.get(userId),
      prisma.lendingRequest.count({ where: { userId, status: { in: OPEN } } }),
      prisma.lendingRequest.count({ where: { userId, createdAt: { gte: startOfDay(new Date()) } } }),
      prisma.lendingRequest.count({ where: { userId, status: 'DEFAULTED' } }),
      prisma.lendingRepayment.groupBy({ by: ['onTime'], where: { request: { userId } }, _count: true }),
      FinancialIntelligenceService.getPicture(userId),
    ]);
    return {
      identityVerified: setup.identityVerified,
      bankLinked: setup.bankLinked,
      mandateActive: setup.mandateActive,
      reputation: user.reputationScore,
      openRequests,
      requestsToday,
      hasDefault: defaults > 0,
      paidOnTime: repayments.find((r) => r.onTime)?._count ?? 0,
      paidLate: repayments.find((r) => !r.onTime)?._count ?? 0,
      picture,
    };
  }

  /** What the member could borrow today, without creating anything. */
  static async limit(userId: string) {
    const [facts, policy] = await Promise.all([this.borrowerFacts(userId), PolicyService.get('lending')]);
    const loan = { amount: policy.config.minAmount, termMonths: 3 };
    const decision = evaluateRisk(facts, loan, policy.config, policy.version);
    const failures = eligibilityFailures(facts, loan, policy.config);
    return {
      eligible: failures.length === 0 && decision.approved,
      creditLimit: failures.length === 0 ? decision.creditLimit : 0,
      riskBand: decision.riskBand,
      annualRate: decision.riskBand ? policy.config.annualRate[decision.riskBand] : null,
      reasons: failures.length > 0 ? failures : decision.reasoning,
      policyVersion: policy.version,
    };
  }

  /** Runs eligibility, then risk. A rejected request is stored with its reasons before failing. */
  static async createRequest(userId: string, input: CreateRequestInput): Promise<LendingRequestView> {
    await FeatureFlagService.assertEnabled('lending.sandbox');
    const policy = await PolicyService.get('lending');
    const loan = { amount: round2(input.amount), termMonths: input.termMonths };
    const facts = await this.borrowerFacts(userId);
    const failures = eligibilityFailures(facts, loan, policy.config);
    const decision = evaluateRisk(facts, loan, policy.config, policy.version);

    const request = await EventBus.transaction(async (tx) => {
      // One member's requests are created one at a time, so the open-request limit holds.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      if (failures.length === 0) {
        const open = await tx.lendingRequest.count({ where: { userId, status: { in: OPEN } } });
        if (open >= policy.config.maxOpenRequests) failures.push('You already have an open community request or loan.');
      }

      let row = await tx.lendingRequest.create({
        data: { userId, reason: input.reason, story: input.story, ...loan, policyVersion: policy.version },
      });
      await tx.lendingEvent.create({ data: { requestId: row.id, toStatus: 'REQUESTED', actorId: userId } });
      row = await this.transition(tx, row, 'ELIGIBILITY_CHECK');

      if (failures.length > 0) {
        return this.transition(tx, row, 'REJECTED', null, failures.join(' '), {
          decision: { ...decision, approved: false, decision: 'NO', reasoning: failures } as unknown as Prisma.InputJsonValue,
          closedAt: new Date(),
        });
      }
      row = await this.transition(tx, row, 'RISK_EVALUATION');
      const assessment = {
        riskScore: decision.riskScore,
        riskBand: decision.riskBand,
        decision: decision as unknown as Prisma.InputJsonValue,
      };
      if (!decision.approved || !decision.riskBand) {
        return this.transition(tx, row, 'REJECTED', null, decision.reasoning.join(' '), { ...assessment, closedAt: new Date() });
      }
      row = await this.transition(tx, row, 'MATCHING', null, null, {
        ...assessment,
        interestRate: policy.config.annualRate[decision.riskBand],
      });
      await EventBus.publish(tx, { type: 'lending.matching', userId, aggregateId: row.id, payload: { amount: loan.amount } });
      return row;
    });

    await AuditTrail.record({
      userId,
      action: 'LENDING_REQUESTED',
      resource: 'lending-request',
      resourceId: request.id,
      outcome: request.status === 'REJECTED' ? 'DENIED' : 'SUCCESS',
      metadata: { amount: loan.amount, riskScore: request.riskScore, policyVersion: policy.version },
    });

    if (request.status === 'REJECTED') {
      const { reasoning } = request.decision as unknown as LendingDecision;
      // Failed checks are each worth fixing, while a risk refusal is summed up by its last line
      const message = failures.length > 0 ? failures.join(' ') : reasoning[reasoning.length - 1];
      throw new PolicyDeniedError(message, { requestId: request.id, reasons: reasoning });
    }
    return this.view(request.id, userId);
  }

  // --- Funding -------------------------------------------------------------

  static async contribute(lenderId: string, requestId: string, amount: number): Promise<LendingRequestView> {
    await FeatureFlagService.assertEnabled('lending.sandbox');
    const policy = await PolicyService.get('lending');
    const lender = await prisma.user.findUniqueOrThrow({ where: { id: lenderId }, select: { isDemo: true } });
    if (!lender.isDemo) await this.assertCanLend(lenderId, amount, policy.config.lender);

    await EventBus.transaction(async (tx) => {
      const request = await this.lock(tx, requestId);
      if (request.userId === lenderId) throw new BadRequestError('You cannot back your own request');
      if (request.status !== 'MATCHING') throw new ConflictError('This request is no longer looking for backers');

      const remaining = round2(num(request.amount) - num(request.fundedAmount));
      const accepted = round2(Math.min(amount, remaining));
      if (accepted < Math.min(policy.config.lender.minContribution, remaining)) {
        throw new BadRequestError(`The minimum contribution is ${inr(policy.config.lender.minContribution)}`);
      }

      const contribution = await tx.lendingContribution.create({ data: { requestId, lenderId, amount: accepted } });
      const updated = await tx.lendingRequest.update({
        where: { id: requestId },
        data: { fundedAmount: { increment: accepted } },
      });
      await EventBus.publish(tx, {
        type: 'lending.backed',
        userId: lenderId,
        aggregateId: requestId,
        payload: { amount: accepted, borrowerId: request.userId, contributionId: contribution.id, reason: request.reason },
      });

      if (num(updated.fundedAmount) >= num(updated.amount)) await this.prepareAgreement(tx, updated);
    });
    return this.view(requestId, lenderId);
  }

  private static async assertCanLend(
    lenderId: string,
    amount: number,
    limits: { noDataExposureLimit: number; maxTotalExposure: number }
  ) {
    const [decision, lent] = await Promise.all([
      PlanningService.canLendMoney(lenderId, amount),
      prisma.lendingContribution.aggregate({
        where: { lenderId, request: { status: { notIn: [...CLOSED_UNFUNDED, 'COMPLETED'] } } },
        _sum: { amount: true, repaidAmount: true },
      }),
    ]);
    if (decision.decision === 'NO') {
      throw new PolicyDeniedError(decision.reasoning[decision.reasoning.length - 1], decision);
    }
    const exposure = Math.max(0, num(lent._sum.amount) - num(lent._sum.repaidAmount));
    const cap = decision.decision === 'INSUFFICIENT_DATA' ? limits.noDataExposureLimit : limits.maxTotalExposure;
    if (exposure + amount > cap) {
      throw new PolicyDeniedError(`Your total lending limit is ${inr(cap)}; ${inr(exposure)} is already lent.`, { exposure, cap });
    }
  }

  private static async prepareAgreement(tx: Tx, request: Request) {
    const rate = num(request.interestRate);
    const { emi, totalRepayable, installments } = buildSchedule(num(request.amount), rate, request.termMonths, new Date());
    await this.transition(tx, request, 'AGREEMENT_PENDING', null, 'Fully funded');
    await tx.lendingAgreement.create({
      data: {
        requestId: request.id,
        principal: request.amount,
        interestRate: rate,
        termMonths: request.termMonths,
        emi,
        totalRepayable,
        policyVersion: request.policyVersion ?? 'unknown',
        terms: [
          `Principal ${inr(num(request.amount))} at ${rate}% a year, reducing balance.`,
          `${installments.length} monthly installments of about ${inr(emi)}; ${inr(totalRepayable)} in total.`,
          'A late payment adds a penalty after the grace period and lowers your reputation.',
          'Sandbox agreement: no real money is lent or repaid.',
        ],
      },
    });
    await EventBus.publish(tx, {
      type: 'lending.agreement-ready',
      userId: request.userId,
      aggregateId: request.id,
      payload: { reason: request.reason, amount: num(request.amount) },
    });
  }

  // --- Agreement and repayment --------------------------------------------

  static async accept(userId: string, requestId: string): Promise<LendingRequestView> {
    await EventBus.transaction(async (tx) => {
      const request = await this.lockOwn(tx, userId, requestId);
      if (request.status !== 'AGREEMENT_PENDING') throw new ConflictError('There is no agreement waiting to be accepted');
      const now = new Date();
      const { installments } = buildSchedule(num(request.amount), num(request.interestRate), request.termMonths, now);
      await tx.lendingAgreement.update({ where: { requestId }, data: { acceptedAt: now } });
      await tx.lendingInstallment.createMany({ data: installments.map((i) => ({ requestId, ...i })) });
      await this.transition(tx, request, 'ACTIVE', userId, 'Agreement accepted', { activatedAt: now });
      await AuditTrail.record({ userId, action: 'LENDING_AGREEMENT_ACCEPTED', resource: 'lending-request', resourceId: requestId }, tx);
      await EventBus.publish(tx, {
        type: 'lending.activated',
        userId,
        aggregateId: requestId,
        payload: { reason: request.reason, amount: num(request.amount), lenderIds: await this.lenderIds(tx, requestId) },
      });
    });
    return this.view(requestId, userId);
  }

  /** Pays the earliest unpaid installment once per key, however often the call is repeated. */
  static async repay(userId: string, requestId: string, key: string): Promise<LendingRequestView> {
    const policy = await PolicyService.get('lending');
    const idempotencyKey = `${requestId}:${key}`;
    await EventBus.transaction(async (tx) => {
      const request = await this.lockOwn(tx, userId, requestId);
      if (await tx.lendingRepayment.findUnique({ where: { idempotencyKey } })) return;
      if (!REPAYABLE.includes(request.status)) throw new ConflictError('This loan has nothing to repay right now');

      const unpaid = await tx.lendingInstallment.findMany({
        where: { requestId, status: { not: 'PAID' } },
        orderBy: { number: 'asc' },
      });
      const installment = unpaid[0];
      if (!installment) throw new ConflictError('Every installment is already paid');

      const now = new Date();
      const amount = num(installment.amount);
      const penalty = latePenalty(amount, installment.dueDate, now, policy.config.overdue);
      const onTime = penalty === 0;
      await tx.lendingInstallment.update({ where: { id: installment.id }, data: { status: 'PAID', paidAt: now, penalty } });
      const repayment = await tx.lendingRepayment.create({
        data: { requestId, installmentId: installment.id, amount, penalty, idempotencyKey, onTime },
      });

      const contributions = await tx.lendingContribution.findMany({ where: { requestId }, orderBy: { createdAt: 'asc' } });
      const shares = splitProportionally(round2(amount + penalty), contributions.map((c) => num(c.amount)));
      for (const [i, c] of contributions.entries()) {
        await tx.lendingContribution.update({ where: { id: c.id }, data: { repaidAmount: { increment: shares[i] } } });
      }

      const lenderIds = [...new Set(contributions.map((c) => c.lenderId))];
      const payload = { reason: request.reason, lenderIds, number: installment.number, amount: round2(amount + penalty), onTime, repaymentId: repayment.id };
      await EventBus.publish(tx, { type: 'lending.repaid', userId, aggregateId: requestId, payload });

      if (unpaid.length === 1) {
        await this.transition(tx, request, 'COMPLETED', userId, 'Fully repaid', { closedAt: now });
        await EventBus.publish(tx, { type: 'lending.completed', userId, aggregateId: requestId, payload: { reason: request.reason, lenderIds } });
      } else if (request.status === 'ACTIVE') {
        await this.transition(tx, request, 'REPAYMENT', userId, 'First installment paid');
      }
    });
    return this.view(requestId, userId);
  }

  static async cancel(userId: string, requestId: string) {
    await EventBus.transaction(async (tx) => {
      const request = await this.lockOwn(tx, userId, requestId);
      if (!canTransition(request.status, 'CANCELLED')) {
        throw new ConflictError('An active loan cannot be cancelled. Repay it or raise a dispute.');
      }
      const lenderIds = await this.lenderIds(tx, requestId);
      await this.transition(tx, request, 'CANCELLED', userId, 'Withdrawn by the borrower', { closedAt: new Date() });
      await EventBus.publish(tx, { type: 'lending.cancelled', userId, aggregateId: requestId, payload: { reason: request.reason, lenderIds } });
    });
    return { id: requestId, stage: 'CANCELLED' };
  }

  // --- Disputes ------------------------------------------------------------

  static async dispute(userId: string, requestId: string, reason: string) {
    await EventBus.transaction(async (tx) => {
      const request = await this.lock(tx, requestId);
      const lenderIds = await this.lenderIds(tx, requestId);
      if (request.userId !== userId && !lenderIds.includes(userId)) throw new NotFoundError('Lending request not found');
      if (!canTransition(request.status, 'DISPUTED')) throw new ConflictError('Only an active loan can be disputed');
      await this.transition(tx, request, 'DISPUTED', userId, reason, { disputedFrom: request.status });
      await AuditTrail.record({ userId, action: 'LENDING_DISPUTED', resource: 'lending-request', resourceId: requestId, metadata: { reason } }, tx);
      await EventBus.publish(tx, {
        type: 'lending.disputed',
        userId,
        aggregateId: requestId,
        payload: { reason: request.reason, partyIds: [request.userId, ...lenderIds] },
      });
    });
    return { id: requestId, stage: 'DISPUTED' };
  }

  static async resolveDispute(adminId: string, requestId: string, input: ResolveDisputeInput) {
    const to = await EventBus.transaction(async (tx) => {
      const request = await this.lock(tx, requestId);
      if (request.status !== 'DISPUTED') throw new ConflictError('This loan is not in dispute');
      const next: LendingStatus = input.outcome === 'DEFAULT' ? 'DEFAULTED' : request.disputedFrom ?? 'ACTIVE';
      await this.transition(tx, request, next, adminId, input.note, { disputedFrom: null });
      await AuditTrail.record(
        { userId: adminId, action: 'LENDING_DISPUTE_RESOLVED', resource: 'lending-request', resourceId: requestId, metadata: input },
        tx
      );
      return next;
    });
    return { id: requestId, stage: to };
  }

  // --- Scheduled work ------------------------------------------------------

  /** Marks late installments and defaults. Runs on a schedule; running it twice changes nothing. */
  static async processOverdue(now = new Date()) {
    const { config } = await PolicyService.get('lending');
    const cutoff = new Date(now.getTime() - config.overdue.graceDays * DAY_MS);
    const late = await prisma.lendingInstallment.findMany({
      where: { status: { not: 'PAID' }, dueDate: { lt: cutoff }, request: { status: { in: ['ACTIVE', 'REPAYMENT'] } } },
      include: { request: { include: { user: { select: { isDemo: true } } } } },
      orderBy: { dueDate: 'asc' },
    });
    let overdue = 0;
    let defaulted = 0;
    for (const installment of late) {
      const { request } = installment;
      if (request.user.isDemo) {
        await this.repay(request.userId, request.id, `demo-${installment.number}`);
        continue;
      }
      const shouldDefault = daysBetween(installment.dueDate, now) > config.overdue.defaultAfterDays;
      await EventBus.transaction(async (tx) => {
        const current = await this.lock(tx, request.id);
        const marked = await tx.lendingInstallment.updateMany({
          where: { id: installment.id, status: 'SCHEDULED' },
          data: { status: 'OVERDUE' },
        });
        const payload = { reason: current.reason, number: installment.number, lenderIds: await this.lenderIds(tx, current.id) };
        if (marked.count > 0) {
          overdue++;
          await EventBus.publish(tx, { type: 'lending.overdue', userId: current.userId, aggregateId: current.id, payload });
        }
        if (shouldDefault && canTransition(current.status, 'DEFAULTED')) {
          defaulted++;
          await this.transition(tx, current, 'DEFAULTED', null, `Installment ${installment.number} unpaid past the limit`);
          await EventBus.publish(tx, { type: 'lending.defaulted', userId: current.userId, aggregateId: current.id, payload });
        }
      });
    }
    if (overdue || defaulted) log.info('Overdue check finished', { overdue, defaulted });
    return { overdue, defaulted };
  }

  // --- Shared helpers ------------------------------------------------------

  /** Moves a request to its next status and records the change. Illegal moves are rejected. */
  private static async transition(
    tx: Tx,
    request: Request,
    to: LendingStatus,
    actorId: string | null = null,
    reason: string | null = null,
    data: Prisma.LendingRequestUpdateInput = {}
  ): Promise<Request> {
    if (!canTransition(request.status, to)) throw new ConflictError(`A loan cannot move from ${request.status} to ${to}`);
    await tx.lendingEvent.create({ data: { requestId: request.id, fromStatus: request.status, toStatus: to, actorId, reason } });
    return tx.lendingRequest.update({ where: { id: request.id }, data: { ...data, status: to } });
  }

  /** Reads a request and holds its row until the transaction ends. */
  private static async lock(tx: Tx, id: string): Promise<Request> {
    await tx.$queryRaw`SELECT id FROM lending_requests WHERE id = ${id} FOR UPDATE`;
    const request = await tx.lendingRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundError('Lending request not found');
    return request;
  }

  private static async lockOwn(tx: Tx, userId: string, id: string): Promise<Request> {
    const request = await this.lock(tx, id);
    if (request.userId !== userId) throw new ForbiddenError('Only the borrower can do this');
    return request;
  }

  private static async lenderIds(tx: Tx, requestId: string): Promise<string[]> {
    const rows = await tx.lendingContribution.findMany({ where: { requestId }, select: { lenderId: true }, distinct: ['lenderId'] });
    return rows.map((r) => r.lenderId);
  }

  private static async view(id: string, viewerId: string): Promise<LendingRequestView> {
    return serialize(await prisma.lendingRequest.findUniqueOrThrow({ where: { id }, include }), viewerId);
  }
}
