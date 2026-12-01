import { randomUUID } from 'crypto';
import { prisma } from '../../config/database.js';
import {
  CreateLendingRequestInput,
  ContributeLendingInput,
  CreatePostInput,
  CreateReplyInput,
  CreateCircleInput,
  ContributeCircleInput,
} from './community.schema.js';
import { NotFoundError, BadRequestError, ForbiddenError } from '../../shared/errors/index.js';
import { generateCommunities } from '../demo-data/generators/community.generator.js';

export interface PostReplyItem {
  id: string;
  authorId: string;
  author: string;
  reputationTitle: string;
  content: string;
  createdAt: string;
}

export interface CommunityPostItem {
  id: string;
  authorId: string;
  author: string;
  avatar: string;
  reputationTitle: string;
  topic: 'Mindset' | 'Goals' | 'Community' | 'Trips' | 'Debt';
  title: string;
  excerpt: string;
  replies: number;
  helped: number;
  helpfulUserIds: string[];
  replyList: PostReplyItem[];
  createdAt: string;
}

export interface PoolRequestItem {
  id: string;
  userId: string;
  name: string;
  avatar: string;
  reputation: number;
  reputationTitle: string;
  amount: number;
  funded: number;
  reason: string;
  story: string;
  termMonths: number;
  interestRate: number;
  backers: number;
  status: string;
  createdAt: string;
}

export interface CircleItem {
  id: string;
  userId: string;
  name: string;
  description: string;
  category: string;
  adminName: string;
  memberCount: number;
  joinedUserIds: string[];
  membersSnapshot: Array<{
    id: string;
    name: string;
    avatar: string;
    role: string;
    totalContributed: number;
  }>;
  sharedGoal: string;
  targetAmount: number;
  totalContributions: number;
  progress: number;
  contributions: Array<{
    id: string;
    contributorName: string;
    isUserContribution: boolean;
    amount: number;
    date: string;
    note?: string;
  }>;
}

const INITIAL_POSTS: CommunityPostItem[] = [
  {
    id: 'post_1',
    authorId: 'peer_lena',
    author: 'Lena M.',
    avatar: '/person-lena.png',
    reputationTitle: 'Mentor',
    topic: 'Mindset',
    title: 'How I stopped feeling guilt every time I spent money',
    excerpt:
      'Naming a dedicated discretionary budget changed everything. Giving myself permission to spend within clear guardrails made me far more consistent with saving on everything else.',
    replies: 2,
    helped: 213,
    helpfulUserIds: [],
    replyList: [
      {
        id: 'rep_101',
        authorId: 'peer_theo',
        author: 'Theo K.',
        reputationTitle: 'Steady Builder',
        content: 'Moving discretionary money into a separate sub-account on payday worked wonders for me too.',
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
      {
        id: 'rep_102',
        authorId: 'peer_priya',
        author: 'Priya S.',
        reputationTitle: 'Trusted Lender',
        content: 'Zero-guilt budgeting is underrated. Consistency beats strictness every single time.',
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'post_2',
    authorId: 'peer_theo',
    author: 'Theo K.',
    avatar: '/person-theo.png',
    reputationTitle: 'Steady Builder',
    topic: 'Goals',
    title: 'Funding an international trip without credit card debt',
    excerpt:
      'I split the full trip estimate into a small weekly transfer so manageable it felt automatic. Nine months later the flights and stays were paid in full before departure.',
    replies: 1,
    helped: 167,
    helpfulUserIds: [],
    replyList: [
      {
        id: 'rep_201',
        authorId: 'peer_daniel',
        author: 'Daniel R.',
        reputationTitle: 'Reliable',
        content: 'Weekly micro-transfers make big ₹1L+ targets feel effortless.',
        createdAt: new Date(Date.now() - 86400000 * 1.5).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 'post_3',
    authorId: 'peer_amara',
    author: 'Amara O.',
    avatar: '/person-amara.png',
    reputationTitle: 'Trusted Lender',
    topic: 'Community',
    title: 'Why peer-backed micro-loans work better when built on trust',
    excerpt:
      'Backing someone’s equipment upgrade and watching every installment arrive early showed how transparent peer reputation outperforms impersonal credit models.',
    replies: 1,
    helped: 142,
    helpfulUserIds: [],
    replyList: [
      {
        id: 'rep_301',
        authorId: 'peer_lena',
        author: 'Lena M.',
        reputationTitle: 'Mentor',
        content: 'Shared accountability changes repayment behavior completely.',
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
  },
  {
    id: 'post_4',
    authorId: 'peer_priya',
    author: 'Priya S.',
    avatar: '/person-priya.png',
    reputationTitle: 'Trusted Lender',
    topic: 'Debt',
    title: 'Clearing a high-APR personal loan 14 months ahead of schedule',
    excerpt:
      'Every time a freelance bonus arrived, I routed 40% straight to principal prepayment instead of upgrading fixed lifestyle expenses.',
    replies: 0,
    helped: 98,
    helpfulUserIds: [],
    replyList: [],
    createdAt: new Date(Date.now() - 86400000 * 9).toISOString(),
  },
];

const INITIAL_POOL_REQUESTS: PoolRequestItem[] = [
  {
    id: 'lend_1',
    userId: 'peer_daniel',
    name: 'Daniel R.',
    avatar: '/person-daniel.png',
    reputation: 791,
    reputationTitle: 'Reliable',
    amount: 18000,
    funded: 12500,
    reason: 'Tools for a new carpentry contract',
    story: 'A commercial fit-out contract came through and requires specialized power tools upfront. Repaying across 4 monthly installments once the first milestone invoice clears.',
    termMonths: 4,
    interestRate: 4.5,
    backers: 7,
    status: 'PENDING',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'lend_2',
    userId: 'peer_priya',
    name: 'Priya S.',
    avatar: '/person-priya.png',
    reputation: 868,
    reputationTitle: 'Trusted Lender',
    amount: 12000,
    funded: 4500,
    reason: 'Nursing certification exam fee',
    story: 'One accredited exam stands between me and a senior ICU nursing grade that increases monthly take-home pay by 22%. Repaying in 3 months.',
    termMonths: 3,
    interestRate: 3.5,
    backers: 3,
    status: 'PENDING',
    createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
  },
  {
    id: 'lend_3',
    userId: 'peer_rohan',
    name: 'Rohan M.',
    avatar: '/person-theo.png',
    reputation: 812,
    reputationTitle: 'Steady Builder',
    amount: 25000,
    funded: 15000,
    reason: 'Solar backup inverter for home studio',
    story: 'Eliminating grid downtime during client video editing sprints. Fixed monthly repayments auto-scheduled from recurring retainer payouts.',
    termMonths: 6,
    interestRate: 4.0,
    backers: 5,
    status: 'PENDING',
    createdAt: new Date(Date.now() - 86400000 * 6).toISOString(),
  },
];

const PEER_LEADERBOARD_BASE = [
  { id: 'peer_priya', name: 'Priya S.', title: 'Trusted Lender', score: 868, badges: 4 },
  { id: 'peer_rohan', name: 'Rohan M.', title: 'Steady Builder', score: 812, badges: 3 },
  { id: 'peer_daniel', name: 'Daniel R.', title: 'Reliable', score: 791, badges: 3 },
  { id: 'peer_lena', name: 'Lena M.', title: 'Mentor', score: 780, badges: 4 },
  { id: 'peer_theo', name: 'Theo K.', title: 'Consistent Saver', score: 745, badges: 2 },
];

export class CommunityService {
  private static postsStore: CommunityPostItem[] = INITIAL_POSTS.map((p) => ({
    ...p,
    helpfulUserIds: [...p.helpfulUserIds],
    replyList: [...p.replyList],
  }));

  private static poolStore: PoolRequestItem[] = INITIAL_POOL_REQUESTS.map((r) => ({ ...r }));
  private static userBackingLedger = new Map<string, Map<string, number>>(); // userId -> (requestId -> totalBacked)
  private static userCirclesCache = new Map<string, CircleItem[]>();
  private static userReputationBonus = new Map<string, number>();

  private static async resolveUserDisplay(userId: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          firstName: true,
          lastName: true,
          reputationScore: true,
          reputationTitle: true,
        },
      });
      if (user) {
        const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'You';
        return {
          name: fullName,
          reputation: user.reputationScore,
          reputationTitle: user.reputationTitle || 'Steady Builder',
        };
      }
    } catch {
      // offline fallback
    }

    const bonus = this.userReputationBonus.get(userId) || 0;
    return {
      name: 'Harsh Bajaj',
      reputation: Math.min(1000, 824 + bonus),
      reputationTitle: 'Steady Builder',
    };
  }

  private static boostReputation(userId: string, delta: number) {
    const currentBonus = this.userReputationBonus.get(userId) || 0;
    this.userReputationBonus.set(userId, Math.min(150, currentBonus + delta));

    prisma.user
      .update({
        where: { id: userId },
        data: { reputationScore: { increment: delta } },
      })
      .catch(() => undefined);
  }

  private static ensureUserCircles(userId: string): CircleItem[] {
    if (this.userCirclesCache.has(userId)) {
      return this.userCirclesCache.get(userId)!;
    }

    const generated = generateCommunities(userId, 'WORKING_PROFESSIONAL', 3).map((c) => ({
      id: c.id,
      userId: c.userId,
      name: c.name,
      description: c.description,
      category: c.category,
      adminName: c.adminName,
      memberCount: c.memberCount,
      joinedUserIds: [userId],
      membersSnapshot: c.membersSnapshot,
      sharedGoal: c.sharedGoal,
      targetAmount: c.targetAmount,
      totalContributions: c.totalContributions,
      progress: c.progress,
      contributions: c.contributions.map((contrib) => ({
        id: contrib.id,
        contributorName: contrib.contributorName,
        isUserContribution: contrib.isUserContribution,
        amount: contrib.amount,
        date: contrib.date instanceof Date ? contrib.date.toISOString() : String(contrib.date),
        note: contrib.note,
      })),
    }));

    this.userCirclesCache.set(userId, generated);
    return generated;
  }

  // =========================================================================
  // DISCUSSIONS / FEED
  // =========================================================================

  static async listPosts(userId: string, topic?: string, search?: string) {
    let items = [...this.postsStore];
    if (topic && topic !== 'All') {
      items = items.filter((p) => p.topic.toLowerCase() === topic.toLowerCase());
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.excerpt.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q)
      );
    }

    return items.map((p) => ({
      ...p,
      isHelpfulByMe: p.helpfulUserIds.includes(userId),
      isAuthor: p.authorId === userId,
    }));
  }

  static async createPost(userId: string, input: CreatePostInput) {
    const profile = await this.resolveUserDisplay(userId);
    const newPost: CommunityPostItem = {
      id: `post_${randomUUID().slice(0, 8)}`,
      authorId: userId,
      author: profile.name,
      avatar: '',
      reputationTitle: profile.reputationTitle,
      topic: input.topic,
      title: input.title,
      excerpt: input.excerpt,
      replies: 0,
      helped: 1,
      helpfulUserIds: [userId],
      replyList: [],
      createdAt: new Date().toISOString(),
    };

    this.postsStore = [newPost, ...this.postsStore];
    this.boostReputation(userId, 2);

    return {
      ...newPost,
      isHelpfulByMe: true,
      isAuthor: true,
    };
  }

  static async toggleHelpful(userId: string, postId: string) {
    const post = this.postsStore.find((p) => p.id === postId);
    if (!post) {
      throw new NotFoundError('Discussion post not found');
    }

    const alreadyHelped = post.helpfulUserIds.includes(userId);
    if (alreadyHelped) {
      post.helpfulUserIds = post.helpfulUserIds.filter((id) => id !== userId);
      post.helped = Math.max(0, post.helped - 1);
    } else {
      post.helpfulUserIds.push(userId);
      post.helped += 1;
    }

    return {
      ...post,
      isHelpfulByMe: !alreadyHelped,
      isAuthor: post.authorId === userId,
    };
  }

  static async addReply(userId: string, postId: string, input: CreateReplyInput) {
    const post = this.postsStore.find((p) => p.id === postId);
    if (!post) {
      throw new NotFoundError('Discussion post not found');
    }

    const profile = await this.resolveUserDisplay(userId);
    const reply: PostReplyItem = {
      id: `rep_${randomUUID().slice(0, 8)}`,
      authorId: userId,
      author: profile.name,
      reputationTitle: profile.reputationTitle,
      content: input.content,
      createdAt: new Date().toISOString(),
    };

    post.replyList = [...post.replyList, reply];
    post.replies = post.replyList.length;
    this.boostReputation(userId, 1);

    return {
      post: {
        ...post,
        isHelpfulByMe: post.helpfulUserIds.includes(userId),
        isAuthor: post.authorId === userId,
      },
      reply,
    };
  }

  static async deletePost(userId: string, postId: string) {
    const post = this.postsStore.find((p) => p.id === postId);
    if (!post) {
      throw new NotFoundError('Discussion post not found');
    }
    if (post.authorId !== userId) {
      throw new ForbiddenError('You can only delete your own discussion posts');
    }

    this.postsStore = this.postsStore.filter((p) => p.id !== postId);
    return true;
  }

  // =========================================================================
  // PEER LENDING POOL
  // =========================================================================

  static async listPoolRequests(userId?: string) {
    let dbRequests: PoolRequestItem[] = [];
    try {
      const rows = await prisma.lendingRequest.findMany({
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              reputationScore: true,
              reputationTitle: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      dbRequests = rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        name: `${r.user?.firstName || ''} ${r.user?.lastName || ''}`.trim() || 'Community Member',
        avatar: '',
        reputation: r.user?.reputationScore || 780,
        reputationTitle: r.user?.reputationTitle || 'Reliable Peer',
        amount: Number(r.amount),
        funded: Number(r.fundedAmount),
        reason: r.reason,
        story: `Community-backed ${r.termMonths}-month micro-loan at ${Number(r.interestRate)}% APR.`,
        termMonths: r.termMonths,
        interestRate: Number(r.interestRate),
        backers: Number(r.fundedAmount) > 0 ? Math.max(1, Math.round(Number(r.fundedAmount) / 2500)) : 0,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      }));
    } catch {
      dbRequests = [];
    }

    const combinedMap = new Map<string, PoolRequestItem>();
    for (const r of dbRequests) combinedMap.set(r.id, r);
    for (const r of this.poolStore) {
      if (!combinedMap.has(r.id)) combinedMap.set(r.id, r);
    }

    const ledger = userId ? this.userBackingLedger.get(userId) : undefined;
    return Array.from(combinedMap.values()).map((r) => ({
      ...r,
      isOwnRequest: Boolean(userId && r.userId === userId),
      myContribution: ledger?.get(r.id) || 0,
    }));
  }

  static async createRequest(userId: string, input: CreateLendingRequestInput) {
    const profile = await this.resolveUserDisplay(userId);
    let createdId = `lend_${randomUUID().slice(0, 8)}`;

    try {
      const dbRow = await prisma.lendingRequest.create({
        data: {
          userId,
          reason: input.reason,
          amount: input.amount,
          termMonths: input.termMonths,
          interestRate: input.interestRate,
        },
      });
      createdId = dbRow.id;
    } catch {
      // offline fallback
    }

    const newItem: PoolRequestItem = {
      id: createdId,
      userId,
      name: profile.name,
      avatar: '',
      reputation: profile.reputation,
      reputationTitle: profile.reputationTitle,
      amount: input.amount,
      funded: 0,
      reason: input.reason,
      story:
        input.story ||
        `Community-backed ${input.termMonths}-month micro-loan at ${input.interestRate}% APR.`,
      termMonths: input.termMonths,
      interestRate: input.interestRate,
      backers: 0,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    this.poolStore = [newItem, ...this.poolStore];

    return {
      ...newItem,
      isOwnRequest: true,
      myContribution: 0,
    };
  }

  static async contribute(requestId: string, input: ContributeLendingInput, userId?: string) {
    if (input.amount <= 0) {
      throw new BadRequestError('Contribution amount must be positive');
    }

    // Check DB first
    let updatedItem: PoolRequestItem | null = null;
    try {
      const request = await prisma.lendingRequest.findUnique({
        where: { id: requestId },
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              reputationScore: true,
              reputationTitle: true,
            },
          },
        },
      });

      if (request) {
        const remaining = Math.max(0, Number(request.amount) - Number(request.fundedAmount));
        const appliedAmount = remaining > 0 ? Math.min(input.amount, remaining) : input.amount;
        const newFunded = Number(request.fundedAmount) + appliedAmount;
        const isFullyFunded = newFunded >= Number(request.amount);

        const updated = await prisma.lendingRequest.update({
          where: { id: requestId },
          data: {
            fundedAmount: newFunded,
            status: isFullyFunded ? 'FUNDED' : 'PENDING',
          },
        });

        updatedItem = {
          id: updated.id,
          userId: updated.userId,
          name: `${request.user?.firstName || ''} ${request.user?.lastName || ''}`.trim() || 'Member',
          avatar: '',
          reputation: request.user?.reputationScore || 780,
          reputationTitle: request.user?.reputationTitle || 'Reliable Peer',
          amount: Number(updated.amount),
          funded: Number(updated.fundedAmount),
          reason: updated.reason,
          story: `Community-backed ${updated.termMonths}-month micro-loan at ${Number(updated.interestRate)}% APR.`,
          termMonths: updated.termMonths,
          interestRate: Number(updated.interestRate),
          backers: Math.max(1, Math.round(Number(updated.fundedAmount) / 2500)),
          status: updated.status,
          createdAt: updated.createdAt.toISOString(),
        };
      }
    } catch {
      // fallback to in-memory
    }

    if (!updatedItem) {
      const target = this.poolStore.find((r) => r.id === requestId);

      if (!target) {
        throw new NotFoundError('Lending request not found');
      }

      if (target.status === 'FUNDED' || target.funded >= target.amount) {
        throw new BadRequestError('This lending request is already fully funded');
      }

      const remaining = Math.max(0, target.amount - target.funded);
      const applied = Math.min(input.amount, remaining);
      target.funded += applied;
      target.backers += 1;
      target.status = target.funded >= target.amount ? 'FUNDED' : 'PENDING';
      updatedItem = { ...target };
    }

    if (userId) {
      const ledger = this.userBackingLedger.get(userId) || new Map<string, number>();
      ledger.set(requestId, (ledger.get(requestId) || 0) + input.amount);
      this.userBackingLedger.set(userId, ledger);
      this.boostReputation(userId, 4);
    }

    return {
      ...updatedItem,
      isOwnRequest: Boolean(userId && updatedItem.userId === userId),
      myContribution: userId ? this.userBackingLedger.get(userId)?.get(requestId) || 0 : 0,
    };
  }

  static async cancelRequest(userId: string, requestId: string) {
    try {
      const dbRow = await prisma.lendingRequest.findUnique({ where: { id: requestId } });
      if (dbRow) {
        if (dbRow.userId !== userId) {
          throw new ForbiddenError('You can only cancel your own lending request');
        }
        await prisma.lendingRequest.delete({ where: { id: requestId } });
      }
    } catch (err) {
      if (err instanceof ForbiddenError) throw err;
    }

    const poolRow = this.poolStore.find((r) => r.id === requestId);

    if (poolRow && poolRow.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own lending request');
    }
    if (!poolRow) {
      return true;
    }

    this.poolStore = this.poolStore.filter((r) => r.id !== requestId);
    return true;
  }

  static getLendingSummary(userId: string) {
    const ledger = this.userBackingLedger.get(userId);
    const dynamicBacked = ledger
      ? Array.from(ledger.values()).reduce((sum, amt) => sum + amt, 0)
      : 0;
    const dynamicCount = ledger ? ledger.size : 0;

    return {
      trustCircle: 14 + dynamicCount,
      activelyBacking: 2 + dynamicCount,
      totalBacked: 18500 + dynamicBacked,
      onTimeRate: 100,
    };
  }

  // =========================================================================
  // SAVINGS CIRCLES
  // =========================================================================

  static async listCircles(userId: string): Promise<CircleItem[]> {
    try {
      const dbCircles = await prisma.community.findMany({
        where: { userId },
        include: {
          contributions: {
            orderBy: { date: 'desc' },
            take: 15,
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (dbCircles.length > 0) {
        const mapped: CircleItem[] = dbCircles.map((c) => ({
          id: c.id,
          userId: c.userId,
          name: c.name,
          description: c.description,
          category: c.category,
          adminName: c.adminName,
          memberCount: c.memberCount,
          joinedUserIds: [userId],
          membersSnapshot: Array.isArray(c.membersSnapshot) ? (c.membersSnapshot as any) : [],
          sharedGoal: c.sharedGoal,
          targetAmount: Number(c.targetAmount),
          totalContributions: Number(c.totalContributions),
          progress: Number(c.progress),
          contributions: (c.contributions || []).map((contrib) => ({
            id: contrib.id,
            contributorName: contrib.contributorName,
            isUserContribution: contrib.isUserContribution,
            amount: Number(contrib.amount),
            date: contrib.date.toISOString(),
            note: contrib.note || undefined,
          })),
        }));
        this.userCirclesCache.set(userId, mapped);
        return mapped;
      }
    } catch {
      // fall through to cache/generated
    }

    return this.ensureUserCircles(userId);
  }

  static async createCircle(userId: string, input: CreateCircleInput): Promise<CircleItem> {
    const profile = await this.resolveUserDisplay(userId);
    const circleId = randomUUID();

    const membersSnapshot = [
      {
        id: userId,
        name: `${profile.name} (You)`,
        avatar: '',
        role: 'ADMIN',
        totalContributed: 0,
      },
    ];

    try {
      await prisma.community.create({
        data: {
          id: circleId,
          userId,
          name: input.name,
          description: input.description,
          category: input.category,
          adminName: profile.name,
          memberCount: 1,
          membersSnapshot,
          sharedGoal: input.sharedGoal,
          targetAmount: input.targetAmount,
          totalContributions: 0,
          progress: 0,
          isDemo: false,
        },
      });
    } catch {
      // offline fallback
    }

    const newCircle: CircleItem = {
      id: circleId,
      userId,
      name: input.name,
      description: input.description,
      category: input.category,
      adminName: profile.name,
      memberCount: 1,
      joinedUserIds: [userId],
      membersSnapshot,
      sharedGoal: input.sharedGoal,
      targetAmount: input.targetAmount,
      totalContributions: 0,
      progress: 0,
      contributions: [],
    };

    const existing = this.ensureUserCircles(userId);
    this.userCirclesCache.set(userId, [newCircle, ...existing]);
    this.boostReputation(userId, 3);

    return newCircle;
  }

  static async toggleJoinCircle(userId: string, circleId: string): Promise<CircleItem> {
    const circles = await this.listCircles(userId);
    const circle = circles.find((c) => c.id === circleId);
    if (!circle) {
      throw new NotFoundError('Savings circle not found');
    }

    const isJoined = circle.joinedUserIds.includes(userId);
    if (isJoined) {
      circle.joinedUserIds = circle.joinedUserIds.filter((id) => id !== userId);
      circle.memberCount = Math.max(1, circle.memberCount - 1);
    } else {
      circle.joinedUserIds.push(userId);
      circle.memberCount += 1;
    }

    try {
      await prisma.community.update({
        where: { id: circleId },
        data: { memberCount: circle.memberCount },
      });
    } catch {
      // offline fallback
    }

    this.userCirclesCache.set(userId, circles);
    return circle;
  }

  static async contributeToCircle(
    userId: string,
    circleId: string,
    input: ContributeCircleInput
  ): Promise<CircleItem> {
    const circles = await this.listCircles(userId);
    const circle = circles.find((c) => c.id === circleId);
    if (!circle) {
      throw new NotFoundError('Savings circle not found');
    }

    const newTotal = circle.totalContributions + input.amount;
    const newProgress =
      circle.targetAmount > 0 ? Math.min(100, Math.round((newTotal / circle.targetAmount) * 1000) / 10) : 0;

    const contribEntry = {
      id: randomUUID(),
      contributorName: 'You',
      isUserContribution: true,
      amount: input.amount,
      date: new Date().toISOString(),
      note: input.note || 'Circle contribution',
    };

    try {
      await prisma.$transaction([
        prisma.communityContribution.create({
          data: {
            id: contribEntry.id,
            communityId: circleId,
            contributorName: 'You',
            isUserContribution: true,
            amount: input.amount,
            note: contribEntry.note,
            isDemo: false,
          },
        }),
        prisma.community.update({
          where: { id: circleId },
          data: {
            totalContributions: newTotal,
            progress: newProgress,
          },
        }),
      ]);
    } catch {
      // offline fallback
    }

    circle.totalContributions = newTotal;
    circle.progress = newProgress;
    circle.contributions = [contribEntry, ...circle.contributions];
    if (!circle.joinedUserIds.includes(userId)) {
      circle.joinedUserIds.push(userId);
      circle.memberCount += 1;
    }

    this.userCirclesCache.set(userId, circles);
    this.boostReputation(userId, 3);
    return circle;
  }

  // =========================================================================
  // LEADERBOARD & OVERVIEW
  // =========================================================================

  static async getLeaderboard(userId: string) {
    const profile = await this.resolveUserDisplay(userId);

    const combined = [
      ...PEER_LEADERBOARD_BASE.map((m) => ({
        ...m,
        isCurrentUser: false,
      })),
      {
        id: userId,
        name: `${profile.name} (You)`,
        title: profile.reputationTitle,
        score: profile.reputation,
        badges: 3,
        isCurrentUser: true,
      },
    ].sort((a, b) => b.score - a.score);

    const ranked = combined.map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));

    const me = ranked.find((r) => r.isCurrentUser) || ranked[0];
    const percentile = Math.max(5, Math.round((me.rank / Math.max(1, ranked.length)) * 25));

    return {
      entries: ranked,
      myRank: me.rank,
      myScore: me.score,
      myPercentile: percentile,
    };
  }

  static async getOverview(userId: string) {
    const [posts, lendingRequests, circles, leaderboard] = await Promise.all([
      this.listPosts(userId),
      this.listPoolRequests(userId),
      this.listCircles(userId),
      this.getLeaderboard(userId),
    ]);

    return {
      posts,
      lendingRequests,
      lendingSummary: this.getLendingSummary(userId),
      circles: circles.map((c) => ({
        ...c,
        isJoined: c.joinedUserIds.includes(userId),
      })),
      leaderboard,
    };
  }
}
