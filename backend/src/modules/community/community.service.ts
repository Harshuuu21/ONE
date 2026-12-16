import { prisma } from '../../config/database.js';
import { displayName } from '../../shared/utils/display-name.js';
import { LendingService } from '../lending/lending.service.js';
import { PreferenceService } from '../settings/preference.service.js';
import { CircleService } from './circle.service.js';
import { DiscussionService } from './discussion.service.js';

const LEADERBOARD_SIZE = 10;

export class CommunityService {
  static async overview(userId: string) {
    const [posts, groups, lendingRequests, lendingSummary, circles, leaderboard] = await Promise.all([
      DiscussionService.listPosts(userId),
      DiscussionService.listGroups(userId),
      LendingService.listPool(userId),
      LendingService.summary(userId),
      CircleService.list(userId),
      this.leaderboard(userId),
    ]);
    return { posts, groups, lendingRequests, lendingSummary, circles, leaderboard };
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
