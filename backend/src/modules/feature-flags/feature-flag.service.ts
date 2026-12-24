import { prisma } from '../../config/database.js';
import { ENV } from '../../config/env.js';
import { NotFoundError, ServiceUnavailableError } from '../../shared/errors/index.js';
import { createLogger } from '../../shared/utils/logger.js';
import { AuditTrail } from '../audit/audit.service.js';

const log = createLogger('flags');

export const FLAGS = {
  'lending.sandbox': 'Peer lending with simulated money. No real funds move.',
  'lending.demo-peers': 'Demo members fund sandbox requests so the full lending flow can be tried alone.',
  'community.posting': 'Creating posts, threads and replies.',
  'assistant.chat': 'The assistant that explains figures from the engines.',
} as const;

export type FlagKey = keyof typeof FLAGS;

const SANDBOX_ONLY: FlagKey[] = ['lending.sandbox', 'lending.demo-peers'];
/** Finished features that are on hold. An administrator can switch them on. */
const ON_HOLD: FlagKey[] = ['lending.sandbox', 'lending.demo-peers'];
const CACHE_MS = 10_000;
let cache: { expiresAt: number; enabled: Set<string> } | null = null;

export class FeatureFlagService {
  static async ensureDefaults() {
    await prisma.featureFlag.createMany({
      data: (Object.keys(FLAGS) as FlagKey[]).map((key) => ({
        key,
        description: FLAGS[key],
        enabled: !ON_HOLD.includes(key),
      })),
      skipDuplicates: true,
    });
  }

  /** Fails closed: an unknown flag, or a flag that cannot be read, is off. */
  static async isEnabled(key: FlagKey): Promise<boolean> {
    if (SANDBOX_ONLY.includes(key) && !ENV.SANDBOX_MODE) return false;
    if (!cache || cache.expiresAt < Date.now()) {
      try {
        const rows = await prisma.featureFlag.findMany({ where: { enabled: true } });
        cache = { enabled: new Set(rows.map((r) => r.key)), expiresAt: Date.now() + CACHE_MS };
      } catch (error) {
        log.error('Could not read feature flags; treating them as off', { error: (error as Error).message });
        return false;
      }
    }
    return cache.enabled.has(key);
  }

  static async assertEnabled(key: FlagKey) {
    if (!(await this.isEnabled(key))) throw new ServiceUnavailableError('This feature is switched off right now');
  }

  static list() {
    return prisma.featureFlag.findMany({ orderBy: { key: 'asc' } });
  }

  static async set(key: string, enabled: boolean, adminId: string) {
    if (!(key in FLAGS)) throw new NotFoundError('Feature flag not found');
    const flag = await prisma.featureFlag.update({ where: { key }, data: { enabled, updatedBy: adminId } });
    await AuditTrail.record({
      userId: adminId,
      action: 'FEATURE_FLAG_CHANGED',
      resource: 'feature-flag',
      resourceId: key,
      metadata: { enabled },
    });
    cache = null;
    return flag;
  }
}
