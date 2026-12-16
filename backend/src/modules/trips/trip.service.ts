import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { formatDay } from '../../shared/utils/dates.js';
import { inr, num, round2, sum } from '../../shared/utils/money.js';
import { PlanningService } from '../planning/planning.service.js';
import { DecisionContext } from '../planning/planning.types.js';
import {
  BreakdownLine,
  BudgetTier,
  ItineraryDay,
  buildBreakdown,
  buildItinerary,
  findDestination,
  suggestDestinations,
  tripDays,
  tripPhase,
} from './trip.engine.js';
import { CreateTripInput, SuggestionsInput, TripExpenseInput, UpdateTripInput } from './trip.schema.js';

const DEFAULT_DAYS = 5;
const MAX_ITINERARY_DAYS = 30;
const include = { expenses: { orderBy: { createdAt: 'desc' as const } } } satisfies Prisma.TripInclude;

type Trip = Prisma.TripGetPayload<{ include: typeof include }>;

const json = (value: unknown) => value as Prisma.InputJsonValue;
const toDate = (value?: string) => (value ? new Date(value) : undefined);
const daysOf = (start?: Date | null, end?: Date | null) =>
  Math.min(MAX_ITINERARY_DAYS, tripDays(start ?? null, end ?? null) ?? DEFAULT_DAYS);

function serialize(trip: Trip) {
  const budget = num(trip.budget);
  const saved = num(trip.saved);
  const spent = num(trip.spent);
  const decision = trip.decision as unknown as DecisionContext | null;
  const breakdown = (trip.breakdown as unknown as BreakdownLine[]).map(({ label, planned }) => {
    const lineSpent = sum(trip.expenses.filter((e) => e.label === label).map((e) => num(e.amount)));
    const left = round2(planned - lineSpent);
    const tone =
      lineSpent === 0 ? 'Nothing spent yet' : left >= 0 ? `${inr(left)} left` : `${inr(-left)} over plan`;
    return { label, planned, spent: lineSpent, tone };
  });
  const { startDate, endDate } = trip;
  return {
    id: trip.id,
    destination: trip.destination,
    image: trip.image,
    startDate,
    endDate,
    dates: startDate && endDate ? `${formatDay(startDate)} – ${formatDay(endDate)}` : 'Dates not set',
    days: tripDays(startDate, endDate) ?? (trip.itinerary as unknown as ItineraryDay[]).length,
    budget,
    saved,
    spent,
    remaining: round2(Math.max(0, budget - saved)),
    travelers: trip.travelersCount,
    travelersCount: trip.travelersCount,
    budgetTier: trip.budgetTier,
    status: tripPhase({ ...trip, saved }, new Date()),
    isCompleted: trip.isCompleted,
    breakdown,
    itinerary: trip.itinerary as unknown as ItineraryDay[],
    expenses: trip.expenses.map((e) => ({
      id: e.id,
      label: e.label,
      amount: num(e.amount),
      note: e.note,
      createdAt: e.createdAt,
    })),
    decision,
    intelligence: decision?.reasoning.join(' ') ?? '',
    createdAt: trip.createdAt,
  };
}

export class TripService {
  static async listUserTrips(userId: string) {
    const trips = await prisma.trip.findMany({ where: { userId }, include, orderBy: { createdAt: 'desc' } });
    return trips.map(serialize);
  }

  static async suggestions(input: SuggestionsInput) {
    return suggestDestinations(input);
  }

  /** Planning decides whether the trip is affordable; this module only stores the answer. */
  private static assess(
    userId: string,
    trip: { budget: number; saved: number; startDate?: Date | null }
  ): Promise<DecisionContext> {
    return PlanningService.canAffordTrip(userId, {
      budget: trip.budget,
      saved: trip.saved,
      startDate: trip.startDate?.toISOString(),
    });
  }

  static async createTrip(userId: string, input: CreateTripInput) {
    if (input.saved > input.budget) throw new BadRequestError('The saved amount cannot be more than the budget');
    const startDate = toDate(input.startDate);
    const endDate = toDate(input.endDate);
    const decision = await this.assess(userId, { budget: input.budget, saved: input.saved, startDate });
    const trip = await EventBus.transaction(async (tx) => {
      const row = await tx.trip.create({
        data: {
          userId,
          destination: input.destination,
          budget: input.budget,
          saved: input.saved,
          startDate,
          endDate,
          travelersCount: input.travelersCount,
          budgetTier: input.budgetTier,
          status: input.saved >= input.budget ? 'FUNDED' : 'PLANNING',
          image: findDestination(input.destination)?.image,
          breakdown: json(buildBreakdown(input.budget, input.budgetTier)),
          itinerary: json(buildItinerary(input.destination, daysOf(startDate, endDate))),
          decision: json(decision),
        },
        include,
      });
      await EventBus.publish(tx, {
        type: 'trip.created',
        userId,
        aggregateId: row.id,
        payload: { destination: row.destination, budget: input.budget },
      });
      return row;
    });
    return serialize(trip);
  }

  static async updateTrip(userId: string, id: string, input: UpdateTripInput) {
    const current = await this.find(userId, id);
    const startDate = toDate(input.startDate) ?? current.startDate;
    const endDate = toDate(input.endDate) ?? current.endDate;
    if (startDate && endDate && startDate > endDate) throw new BadRequestError('The trip must end after it starts');
    const budget = input.budget ?? num(current.budget);
    const tier = input.budgetTier ?? (current.budgetTier as BudgetTier);
    const destination = input.destination ?? current.destination;
    const saved = num(current.saved);
    if (saved > budget) throw new BadRequestError(`You already saved ${inr(saved)}, so the budget cannot be lower`);

    const decision = await this.assess(userId, { budget, saved, startDate });
    const movedPlan = destination !== current.destination || input.startDate || input.endDate;
    const status = input.isCompleted ? 'COMPLETED' : saved >= budget ? 'FUNDED' : 'PLANNING';
    const trip = await EventBus.transaction(async (tx) => {
      const row = await tx.trip.update({
        where: { id },
        data: {
          destination,
          budget,
          startDate,
          endDate,
          travelersCount: input.travelersCount,
          budgetTier: tier,
          isCompleted: input.isCompleted,
          status,
          image: input.destination ? findDestination(destination)?.image ?? null : undefined,
          breakdown: json(buildBreakdown(budget, tier)),
          itinerary: movedPlan ? json(buildItinerary(destination, daysOf(startDate, endDate))) : undefined,
          decision: json(decision),
        },
        include,
      });
      await EventBus.publish(tx, { type: 'trip.updated', userId, aggregateId: id, payload: { destination } });
      return row;
    });
    return serialize(trip);
  }

  /** Sets money aside for the trip. Anything above the remaining budget is not taken. */
  static async fundTrip(userId: string, id: string, requested: number) {
    const funded = await EventBus.transaction(async (tx) => {
      const trip = await this.lock(tx, userId, id);
      const remaining = round2(num(trip.budget) - num(trip.saved));
      if (trip.isCompleted) throw new ConflictError('This trip is already complete');
      if (remaining <= 0) throw new ConflictError('This trip is already fully funded');
      const amount = round2(Math.min(requested, remaining));
      const isFunded = amount >= remaining;
      const row = await tx.trip.update({
        where: { id },
        data: { saved: { increment: amount }, status: isFunded ? 'FUNDED' : undefined },
      });
      await EventBus.publish(tx, {
        type: 'trip.funded',
        userId,
        aggregateId: id,
        payload: { destination: row.destination, amount, isFunded },
      });
      return row;
    });
    const decision = await this.assess(userId, {
      budget: num(funded.budget),
      saved: num(funded.saved),
      startDate: funded.startDate,
    });
    return serialize(await prisma.trip.update({ where: { id }, data: { decision: json(decision) }, include }));
  }

  static async addExpense(userId: string, id: string, input: TripExpenseInput) {
    const trip = await EventBus.transaction(async (tx) => {
      const current = await this.lock(tx, userId, id);
      const labels = (current.breakdown as unknown as BreakdownLine[]).map((b) => b.label);
      if (!labels.includes(input.label)) throw new BadRequestError(`Choose one of: ${labels.join(', ')}`);
      await tx.tripExpense.create({ data: { tripId: id, userId, ...input } });
      const row = await tx.trip.update({ where: { id }, data: { spent: { increment: input.amount } }, include });
      await EventBus.publish(tx, {
        type: 'trip.updated',
        userId,
        aggregateId: id,
        payload: { destination: row.destination },
      });
      return row;
    });
    return serialize(trip);
  }

  static async deleteTrip(userId: string, id: string) {
    await EventBus.transaction(async (tx) => {
      const trip = await this.lock(tx, userId, id);
      await tx.trip.delete({ where: { id } });
      await EventBus.publish(tx, {
        type: 'trip.deleted',
        userId,
        aggregateId: id,
        payload: { destination: trip.destination },
      });
    });
    return { id };
  }

  private static async find(userId: string, id: string) {
    const trip = await prisma.trip.findFirst({ where: { id, userId } });
    if (!trip) throw new NotFoundError('Trip not found');
    return trip;
  }

  private static async lock(tx: Prisma.TransactionClient, userId: string, id: string) {
    await tx.$queryRaw`SELECT id FROM trips WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
    const trip = await tx.trip.findFirst({ where: { id, userId } });
    if (!trip) throw new NotFoundError('Trip not found');
    return trip;
  }
}
