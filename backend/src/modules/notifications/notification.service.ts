import { Prisma } from '@prisma/client';
import { Db, prisma } from '../../config/database.js';
import { NotFoundError } from '../../shared/errors/index.js';
import { PreferenceService } from '../settings/preference.service.js';

export type NotificationCategory = 'FINANCE' | 'GOALS' | 'TRIPS' | 'COMMUNITY' | 'LENDING' | 'SECURITY';
export type NotificationPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';

export interface NotificationInput {
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  priority?: NotificationPriority;
  link?: string;
  /** The same key never produces a second notification for the same user. */
  dedupeKey: string;
}

/** The only place notifications are created, so deduplication and preferences always apply. */
export class NotificationService {
  static async notify(input: NotificationInput, db: Db = prisma): Promise<void> {
    const mandatory = input.category === 'SECURITY' || input.priority === 'CRITICAL';
    if (!mandatory) {
      const { notifications } = await PreferenceService.get(input.userId, db);
      if (notifications.categories[input.category] === false) return;
    }
    await db.notification.createMany({
      data: [{ ...input, priority: input.priority ?? 'NORMAL' }],
      skipDuplicates: true,
    });
  }

  static async list(userId: string, options: { unreadOnly?: boolean; take?: number } = {}) {
    const where: Prisma.NotificationWhereInput = { userId, readAt: options.unreadOnly ? null : undefined };
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: options.take ?? 50 }),
      prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { items, unreadCount };
  }

  static async markRead(userId: string, id: string) {
    const item = await prisma.notification.findFirst({ where: { id, userId } });
    if (!item) throw new NotFoundError('Notification not found');
    return item.readAt ? item : prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  }

  static async markAllRead(userId: string) {
    const { count } = await prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: count };
  }
}
