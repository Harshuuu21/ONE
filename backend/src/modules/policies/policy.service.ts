import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { BadRequestError, NotFoundError } from '../../shared/errors/index.js';
import { AuditTrail } from '../audit/audit.service.js';
import { POLICY_DEFINITIONS, POLICY_KEYS, PolicyConfig, PolicyKey } from './policy.registry.js';

export interface ActivePolicy<K extends PolicyKey> {
  version: string; // "planning@3", stored with every decision
  config: PolicyConfig<K>;
}

const CACHE_MS = 30_000;
const cache = new Map<PolicyKey, { expiresAt: number; policy: ActivePolicy<any> }>();

export class PolicyService {
  /** Creates version 1 of any policy that does not exist yet. Safe to run on every start. */
  static async ensureDefaults() {
    await prisma.policyVersion.createMany({
      data: POLICY_KEYS.map((key) => ({
        key,
        version: 1,
        config: POLICY_DEFINITIONS[key].defaults as Prisma.InputJsonValue,
        isActive: true,
        changeNote: 'Provisional defaults',
      })),
      skipDuplicates: true,
    });
  }

  static async get<K extends PolicyKey>(key: K): Promise<ActivePolicy<K>> {
    const cached = cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.policy;

    const row = await prisma.policyVersion.findFirst({
      where: { key, isActive: true },
      orderBy: { version: 'desc' },
    });
    if (!row) throw new Error(`Policy "${key}" has no active version`);
    const policy: ActivePolicy<K> = {
      version: `${key}@${row.version}`,
      config: POLICY_DEFINITIONS[key].schema.parse(row.config) as PolicyConfig<K>,
    };
    cache.set(key, { policy, expiresAt: Date.now() + CACHE_MS });
    return policy;
  }

  static list() {
    return prisma.policyVersion.findMany({ where: { isActive: true }, orderBy: { key: 'asc' } });
  }

  static async history(key: string) {
    const versions = await prisma.policyVersion.findMany({ where: { key }, orderBy: { version: 'desc' } });
    if (versions.length === 0) throw new NotFoundError('Policy not found');
    return versions;
  }

  /** Validates and activates a new version. Earlier versions are kept to explain past decisions. */
  static async publish(key: string, config: unknown, changeNote: string, adminId: string) {
    const policyKey = POLICY_KEYS.find((k) => k === key);
    if (!policyKey) throw new NotFoundError('Policy not found');
    const parsed = POLICY_DEFINITIONS[policyKey].schema.safeParse(config);
    if (!parsed.success) {
      throw new BadRequestError('Policy configuration is invalid', { issues: parsed.error.issues });
    }
    const created = await prisma.$transaction(async (tx) => {
      const latest = await tx.policyVersion.findFirst({ where: { key }, orderBy: { version: 'desc' } });
      await tx.policyVersion.updateMany({ where: { key, isActive: true }, data: { isActive: false } });
      const row = await tx.policyVersion.create({
        data: {
          key,
          version: (latest?.version ?? 0) + 1,
          config: parsed.data as Prisma.InputJsonValue,
          isActive: true,
          changeNote,
          createdBy: adminId,
        },
      });
      await AuditTrail.record(
        {
          userId: adminId,
          action: 'POLICY_PUBLISHED',
          resource: 'policy',
          resourceId: row.id,
          metadata: { key, version: row.version, changeNote },
        },
        tx
      );
      return row;
    });
    cache.delete(policyKey);
    return created;
  }
}
