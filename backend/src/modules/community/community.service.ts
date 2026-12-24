import { prisma } from '../../config/database.js';
import { displayName } from '../../shared/utils/display-name.js';
import { FeatureFlagService } from '../feature-flags/feature-flag.service.js';
import { LendingService } from '../lending/lending.service.js';
import { PreferenceService } from '../settings/preference.service.js';
import { DiscussionService } from './discussion.service.js';

const LEADERBOARD_SIZE = 10;

export class CommunityService {
  static async overview(userId: string) {
    const [posts, circles, leaderboard, me, isLendingOpen] = await Promise.all([
      DiscussionService.listPosts(userId),
      DiscussionService.listCircles(userId),
      this.leaderboard(userId),
      prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { rulesAcceptedAt: true, nickname: true } }),
      FeatureFlagService.isEnabled('lending.sandbox'),
    ]);
    return {
      posts,
      circles,
      leaderboard,
      rulesAccepted: me.rulesAcceptedAt !== null,
      nickname: me.nickname,
      /** Null while peer lending is on hold. */
      lending: isLendingOpen
        ? { requests: await LendingService.listPool(userId), summary: await LendingService.summary(userId) }
        : null,
    };
  }

  /** Ranked by reputation. Members who opted out are hidden from everyone but themselves. */
  static async leaderboard(userId: string) {
    const [me, preferences, hidden] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      PreferenceService.get(userId),
      prisma.userPreference.findMany({
        where: { privacy: { path: ['showOnLeaderboard'], equals: false }, userId: { not: userId } },
        select: { userId: true },
      }),
    ]);
    const visible = { id: { notIn: hidden.map((h) => h.userId) } };
    const ahead = {
      ...visible,
      OR: [
        { reputationScore: { gt: me.reputationScore } },
        { reputationScore: me.reputationScore, createdAt: { lt: me.createdAt } },
      ],
    };
    const [top, above, total] = await Promise.all([
      prisma.user.findMany({
        where: visible,
        orderBy: [{ reputationScore: 'desc' }, { createdAt: 'asc' }],
        take: LEADERBOARD_SIZE,
      }),
      prisma.user.count({ where: ahead }),
      prisma.user.count({ where: visible }),
    ]);
    const myRank = above + 1;
    const toEntry = (user: typeof me, rank: number) => ({
      id: user.id,
      rank,
      name: displayName(user),
      title: user.reputationTitle,
      score: user.reputationScore,
      isCurrentUser: user.id === userId,
    });
    const entries = top.map((user, i) => toEntry(user, i + 1));
    if (!entries.some((e) => e.isCurrentUser)) entries.push(toEntry(me, myRank));
    return {
      entries,
      myRank,
      myScore: me.reputationScore,
      myPercentile: Math.max(1, Math.round((myRank / total) * 100)),
      isVisible: preferences.privacy.showOnLeaderboard,
    };
  }
}
