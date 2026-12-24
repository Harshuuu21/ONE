import { prisma } from '../../config/database.js';
import { formatDay } from '../../shared/utils/dates.js';
import { inr, num } from '../../shared/utils/money.js';
import { SafetyService } from '../community/safety.service.js';

const PER_TYPE = 5;

export interface SearchResult {
  id: string;
  type: 'TRANSACTION' | 'GOAL' | 'TRIP' | 'POST' | 'CIRCLE';
  title: string;
  subtitle: string;
  href: string;
}

/** Searches the member's own records plus public community content. */
export class SearchService {
  static async search(userId: string, q: string): Promise<SearchResult[]> {
    const contains = { contains: q, mode: 'insensitive' as const };
    const take = PER_TYPE;
    const blocked = await SafetyService.blockedIds(userId);
    const [transactions, goals, trips, posts, circles] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId, OR: [{ title: contains }, { merchant: contains }, { category: contains }, { note: contains }] },
        orderBy: { date: 'desc' },
        take,
      }),
      prisma.goal.findMany({ where: { userId, OR: [{ title: contains }, { category: contains }] }, take }),
      prisma.trip.findMany({ where: { userId, destination: contains }, take }),
      prisma.communityPost.findMany({
        where: { circleId: null, hiddenAt: null, authorId: { notIn: blocked }, OR: [{ title: contains }, { content: contains }] },
        orderBy: { createdAt: 'desc' },
        take,
      }),
      prisma.circle.findMany({ where: { hiddenAt: null, OR: [{ name: contains }, { topic: contains }] }, take }),
    ]);
    return [
      ...goals.map((g) => ({
        id: g.id,
        type: 'GOAL' as const,
        title: g.title,
        subtitle: `${inr(num(g.currentAmount))} of ${inr(num(g.targetAmount))}`,
        href: '/goals',
      })),
      ...trips.map((t) => ({
        id: t.id,
        type: 'TRIP' as const,
        title: t.destination,
        subtitle: `${inr(num(t.saved))} of ${inr(num(t.budget))} saved`,
        href: '/trips',
      })),
      ...transactions.map((t) => ({
        id: t.id,
        type: 'TRANSACTION' as const,
        title: t.merchant ?? t.title,
        subtitle: `${t.type === 'INCOME' ? '+' : '−'}${inr(num(t.amount))} on ${formatDay(t.date)}${t.isDemo ? ' (Demo)' : ''}`,
        href: '/activity',
      })),
      ...posts.map((p) => ({ id: p.id, type: 'POST' as const, title: p.title, subtitle: p.topic, href: '/community' })),
      ...circles.map((c) => ({ id: c.id, type: 'CIRCLE' as const, title: c.name, subtitle: c.topic, href: '/community' })),
    ];
  }
}
