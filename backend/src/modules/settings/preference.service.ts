import { Prisma } from '@prisma/client';
import { Db, prisma } from '../../config/database.js';
import { UpdatePreferencesInput } from './settings.schema.js';

export interface Preferences {
  notifications: {
    push: boolean;
    email: boolean;
    sms: boolean;
    categories: Record<string, boolean>;
  };
  privacy: { shareAnonymousInsights: boolean; showOnLeaderboard: boolean; personalisedAssistant: boolean };
  permissions: Record<string, boolean>;
}

const DEFAULTS: Preferences = {
  notifications: {
    push: true,
    email: false,
    sms: false,
    categories: { FINANCE: true, GOALS: true, TRIPS: true, COMMUNITY: true, LENDING: true },
  },
  privacy: { shareAnonymousInsights: false, showOnLeaderboard: true, personalisedAssistant: true },
  permissions: {},
};

export class PreferenceService {
  static async get(userId: string, db: Db = prisma): Promise<Preferences> {
    const row = await db.userPreference.findUnique({ where: { userId } });
    if (!row) return DEFAULTS;
    const notifications = row.notifications as unknown as Preferences['notifications'];
    return {
      notifications: {
        ...DEFAULTS.notifications,
        ...notifications,
        categories: { ...DEFAULTS.notifications.categories, ...notifications.categories },
      },
      privacy: { ...DEFAULTS.privacy, ...(row.privacy as object) },
      permissions: { ...DEFAULTS.permissions, ...(row.permissions as object) },
    };
  }

  /** Merges the given fields into the stored preferences. */
  static async update(userId: string, input: UpdatePreferencesInput): Promise<Preferences> {
    const current = await this.get(userId);
    const next: Preferences = {
      notifications: {
        ...current.notifications,
        ...input.notifications,
        categories: { ...current.notifications.categories, ...input.notifications?.categories },
      },
      privacy: { ...current.privacy, ...input.privacy },
      permissions: { ...current.permissions, ...input.permissions },
    };
    const data = next as unknown as Record<keyof Preferences, Prisma.InputJsonObject>;
    await prisma.userPreference.upsert({ where: { userId }, create: { userId, ...data }, update: data });
    return next;
  }
}
