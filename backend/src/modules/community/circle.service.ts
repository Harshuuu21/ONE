import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { BadRequestError, NotFoundError } from '../../shared/errors/index.js';
import { displayName } from '../../shared/utils/display-name.js';
import { num, round2, sum } from '../../shared/utils/money.js';
import { ContributeCircleInput, CreateCircleInput } from './community.schema.js';

const include = {
  members: {
    include: { user: { select: { firstName: true, lastName: true, isDemo: true, avatarUrl: true } } },
    orderBy: { joinedAt: 'asc' as const },
  },
  contributions: { orderBy: { date: 'desc' as const } },
} satisfies Prisma.CommunityInclude;

type Circle = Prisma.CommunityGetPayload<{ include: typeof include }>;

interface SimulatedMember {
  id: string;
  name: string;
  avatar: string;
  role: string;
  totalContributed: number;
}

function serialize(circle: Circle, viewerId: string) {
  const simulated = circle.isDemo
    ? (circle.membersSnapshot as unknown as SimulatedMember[]).map((m) => ({ ...m, name: `${m.name} (Demo)` }))
    : [];
  const real = circle.members.map((m) => ({
    id: m.userId,
    name: displayName(m.user),
    avatar: m.user.avatarUrl,
    role: m.role,
    totalContributed: sum(circle.contributions.filter((c) => c.userId === m.userId).map((c) => num(c.amount))),
  }));
  return {
    id: circle.id,
    name: circle.name,
    description: circle.description,
    category: circle.category,
    adminName: circle.isDemo ? `${circle.adminName} (Demo)` : circle.adminName,
    memberCount: simulated.length + real.length,
    isJoined: real.some((m) => m.id === viewerId),
    isDemo: circle.isDemo,
    membersSnapshot: [...real, ...simulated],
    sharedGoal: circle.sharedGoal,
    targetAmount: num(circle.targetAmount),
    totalContributions: num(circle.totalContributions),
    progress: num(circle.progress),
    contributions: circle.contributions.slice(0, 50).map((c) => ({
      id: c.id,
      contributorName: c.contributorName,
      isUserContribution: c.userId === viewerId,
      amount: num(c.amount),
      date: c.date,
      note: c.note,
    })),
  };
}

/**
 * Savings circles track pledges towards a shared goal. ONE records who pledged what;
 * it does not hold or move the money.
 */
export class CircleService {
  private static visibleTo(userId: string): Prisma.CommunityWhereInput {
    return { OR: [{ isPublic: true }, { userId }, { members: { some: { userId } } }] };
  }

  static async list(viewerId: string) {
    const rows = await prisma.community.findMany({
      where: this.visibleTo(viewerId),
      include,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((c) => serialize(c, viewerId));
  }

  private static async find(viewerId: string, id: string): Promise<Circle> {
    const circle = await prisma.community.findFirst({ where: { id, ...this.visibleTo(viewerId) }, include });
    if (!circle) throw new NotFoundError('Savings circle not found');
    return circle;
  }

  static async create(userId: string, input: CreateCircleInput) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const circle = await EventBus.transaction(async (tx) => {
      const row = await tx.community.create({
        data: {
          ...input,
          userId,
          adminName: displayName(user),
          membersSnapshot: [],
          members: { create: { userId, role: 'ADMIN' } },
        },
        include,
      });
      await EventBus.publish(tx, {
        type: 'circle.created',
        userId,
        aggregateId: row.id,
        payload: { name: row.name },
      });
      return row;
    });
    return serialize(circle, userId);
  }

  static async toggleJoin(userId: string, id: string) {
    const circle = await this.find(userId, id);
    const membership = circle.members.find((m) => m.userId === userId);
    if (membership?.role === 'ADMIN') throw new BadRequestError('You started this circle, so you cannot leave it');
    await EventBus.transaction(async (tx) => {
      if (membership) {
        await tx.communityMember.deleteMany({ where: { id: membership.id } });
        return;
      }
      await tx.communityMember.createMany({ data: [{ communityId: id, userId }], skipDuplicates: true });
      await EventBus.publish(tx, {
        type: 'circle.joined',
        userId,
        aggregateId: id,
        payload: { name: circle.name },
      });
    });
    return serialize(await this.find(userId, id), userId);
  }

  /** Contributing also joins the circle. */
  static async contribute(userId: string, id: string, input: ContributeCircleInput) {
    const circle = await this.find(userId, id);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const amount = round2(input.amount);
    await EventBus.transaction(async (tx) => {
      await tx.communityMember.createMany({ data: [{ communityId: id, userId }], skipDuplicates: true });
      const contribution = await tx.communityContribution.create({
        data: {
          communityId: id,
          userId,
          contributorName: displayName(user),
          isUserContribution: true,
          amount,
          note: input.note,
        },
      });
      const updated = await tx.community.update({
        where: { id },
        data: { totalContributions: { increment: amount } },
      });
      const progress = Math.min(100, round2((num(updated.totalContributions) / num(updated.targetAmount)) * 100));
      await tx.community.update({ where: { id }, data: { progress } });
      await EventBus.publish(tx, {
        type: 'circle.contributed',
        userId,
        aggregateId: id,
        payload: { contributionId: contribution.id, amount, name: circle.name },
      });
    });
    return serialize(await this.find(userId, id), userId);
  }
}
