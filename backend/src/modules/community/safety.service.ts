import { prisma } from '../../config/database.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors/index.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { displayName } from '../../shared/utils/display-name.js';
import { AuditTrail } from '../audit/audit.service.js';
import { PolicyService } from '../policies/policy.service.js';
import { ReportInput } from './community.schema.js';

type TargetType = ReportInput['targetType'];

/** Keeps circles safe: community rules, blocking, reporting, and the moderators' queue. */
export class SafetyService {
  static async acceptRules(userId: string) {
    const { rulesAcceptedAt } = await prisma.user.update({
      where: { id: userId },
      data: { rulesAcceptedAt: new Date() },
    });
    return { rulesAcceptedAt };
  }

  static async assertCanPost(userId: string) {
    const { rulesAcceptedAt, postingBannedAt } = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { rulesAcceptedAt: true, postingBannedAt: true },
    });
    if (postingBannedAt) throw new ForbiddenError('A moderator has stopped you from posting in the community');
    if (!rulesAcceptedAt) {
      throw new ForbiddenError('Please read and accept the community rules first', { rulesRequired: true });
    }
  }

  /** Everyone this member blocked, and everyone who blocked them. Neither sees the other. */
  static async blockedIds(userId: string): Promise<string[]> {
    const rows = await prisma.userBlock.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    });
    return rows.map((r) => (r.blockerId === userId ? r.blockedId : r.blockerId));
  }

  static async listBlocks(userId: string) {
    const rows = await prisma.userBlock.findMany({
      where: { blockerId: userId },
      include: { blocked: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({ userId: r.blockedId, name: displayName(r.blocked), blockedAt: r.createdAt }));
  }

  static async block(userId: string, blockedId: string) {
    if (userId === blockedId) throw new BadRequestError('You cannot block yourself');
    if (!(await prisma.user.findUnique({ where: { id: blockedId }, select: { id: true } }))) {
      throw new NotFoundError('Member not found');
    }
    await prisma.userBlock.createMany({ data: [{ blockerId: userId, blockedId }], skipDuplicates: true });
    return this.listBlocks(userId);
  }

  static async unblock(userId: string, blockedId: string) {
    await prisma.userBlock.deleteMany({ where: { blockerId: userId, blockedId } });
    return this.listBlocks(userId);
  }

  /** Stores one report per member and target. Enough separate reports hide a post until it is reviewed. */
  static async report(userId: string, input: ReportInput) {
    const { targetType, targetId, reason, details } = input;
    const target = await this.describe(targetType, targetId);
    if (!target) throw new NotFoundError('That content no longer exists');
    if (target.authorId === userId) throw new BadRequestError('You cannot report yourself');
    await prisma.contentReport.upsert({
      where: { reporterId_targetType_targetId: { reporterId: userId, targetType, targetId } },
      create: { reporterId: userId, targetType, targetId, reason, details },
      update: { reason, details },
    });
    const { config } = await PolicyService.get('moderation');
    const open = await prisma.contentReport.count({ where: { targetType, targetId, status: 'OPEN' } });
    // Circles and members are only ever hidden by a moderator, so a few people cannot silence someone
    const isHidden = (targetType === 'POST' || targetType === 'REPLY') && open >= config.hideAfterReports;
    if (isHidden) await this.setHidden(targetType, targetId, true);
    return { received: true, isHidden };
  }

  /** Open reports for moderators, one row per target, most reported first. */
  static async queue() {
    const reports = await prisma.contentReport.findMany({
      where: { status: 'OPEN' },
      orderBy: { createdAt: 'asc' },
      take: 500,
    });
    const byTarget = new Map<string, typeof reports>();
    for (const r of reports) {
      const key = `${r.targetType}:${r.targetId}`;
      byTarget.set(key, [...(byTarget.get(key) ?? []), r]);
    }
    const items = await Promise.all(
      [...byTarget.values()].map(async (group) => {
        const [first] = group;
        const target = await this.describe(first.targetType as TargetType, first.targetId);
        return {
          reportId: first.id,
          targetType: first.targetType,
          targetId: first.targetId,
          text: target?.text ?? 'Already deleted',
          author: target?.author ?? null,
          isHidden: target?.isHidden ?? false,
          count: group.length,
          reasons: [...new Set(group.map((r) => r.reason))],
          details: group.flatMap((r) => (r.details ? [r.details] : [])),
          firstReportedAt: first.createdAt,
        };
      })
    );
    return items.sort((a, b) => b.count - a.count);
  }

  /** Settles every open report about the same target. Removing a member hides everything they wrote and stops new posts. */
  static async resolve(moderatorId: string, reportId: string, action: 'REMOVE' | 'DISMISS') {
    const report = await prisma.contentReport.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundError('Report not found');
    const targetType = report.targetType as TargetType;
    const { targetId } = report;
    await this.setHidden(targetType, targetId, action === 'REMOVE');
    const open = { targetType, targetId, status: 'OPEN' as const };
    await EventBus.transaction(async (tx) => {
      const reporters = await tx.contentReport.findMany({ where: open, select: { reporterId: true } });
      await tx.contentReport.updateMany({
        where: open,
        data: {
          status: action === 'REMOVE' ? 'REMOVED' : 'DISMISSED',
          resolvedBy: moderatorId,
          resolvedAt: new Date(),
        },
      });
      if (action !== 'REMOVE') return;
      for (const { reporterId } of reporters) {
        await EventBus.publish(tx, { type: 'report.upheld', userId: reporterId, aggregateId: targetId, payload: { targetType } });
      }
    });
    await AuditTrail.record({
      userId: moderatorId,
      action: action === 'REMOVE' ? 'CONTENT_REMOVED' : 'REPORT_DISMISSED',
      resource: targetType.toLowerCase(),
      resourceId: targetId,
      metadata: { reason: report.reason },
    });
    return this.queue();
  }

  private static async setHidden(targetType: TargetType, id: string, hidden: boolean) {
    const data = { hiddenAt: hidden ? new Date() : null };
    if (targetType === 'POST') await prisma.communityPost.updateMany({ where: { id }, data });
    if (targetType === 'REPLY') await prisma.communityReply.updateMany({ where: { id }, data });
    if (targetType === 'CIRCLE') await prisma.circle.updateMany({ where: { id }, data });
    if (targetType === 'MEMBER' && hidden) {
      await prisma.user.update({ where: { id }, data: { postingBannedAt: data.hiddenAt } });
      await prisma.communityPost.updateMany({ where: { authorId: id }, data });
      await prisma.communityReply.updateMany({ where: { authorId: id }, data });
    }
  }

  private static async describe(targetType: TargetType, id: string) {
    switch (targetType) {
      case 'POST': {
        const row = await prisma.communityPost.findUnique({ where: { id }, include: { author: true } });
        return row && {
          authorId: row.authorId as string | null,
          author: displayName(row.author),
          text: `${row.title}\n${row.content}`,
          isHidden: row.hiddenAt !== null,
        };
      }
      case 'REPLY': {
        const row = await prisma.communityReply.findUnique({ where: { id }, include: { author: true } });
        return row && {
          authorId: row.authorId as string | null,
          author: displayName(row.author),
          text: row.content,
          isHidden: row.hiddenAt !== null,
        };
      }
      case 'CIRCLE': {
        const row = await prisma.circle.findUnique({ where: { id }, include: { creator: true } });
        return row && {
          authorId: row.creatorId,
          author: row.creator ? displayName(row.creator) : 'ONE',
          text: `${row.name}\n${row.description}`,
          isHidden: row.hiddenAt !== null,
        };
      }
      case 'MEMBER': {
        const row = await prisma.user.findUnique({ where: { id } });
        return row && { authorId: row.id as string | null, author: displayName(row), text: displayName(row), isHidden: row.postingBannedAt !== null };
      }
    }
  }
}
