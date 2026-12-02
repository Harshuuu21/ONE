import { randomUUID } from 'crypto';
import { prisma } from '../../config/database.js';
import {
  CreateLendingRequestInput,
  ContributeLendingInput,
  CreatePostInput,
  CreateReplyInput,
  CreateCircleInput,
  ContributeCircleInput,
  CreateGroupInput,
  CreateGroupThreadInput,
  CreateGroupThreadReplyInput,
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

export type GroupTopic = 'Shopping' | 'Hoteling' | 'Stocks' | 'Travel' | 'Tech' | 'Housing' | 'Lifestyle';

export interface GroupThreadItem {
  id: string;
  authorId: string;
  author: string;
  avatar: string;
  reputationTitle: string;
  title: string;
  content: string;
  helped: number;
  helpfulUserIds: string[];
  replies: number;
  replyList: PostReplyItem[];
  createdAt: string;
}

export interface InterestGroupItem {
  id: string;
  name: string;
  topic: GroupTopic;
  description: string;
  createdBy: string;
  memberCount: number;
  joinedUserIds: string[];
  threads: GroupThreadItem[];
  createdAt: string;
}

const PEER_LEADERBOARD_BASE = [
  { id: 'peer_priya', name: 'Priya S.', title: 'Trusted Lender', score: 868, badges: 4 },
  { id: 'peer_rohan', name: 'Rohan M.', title: 'Steady Builder', score: 812, badges: 3 },
  { id: 'peer_daniel', name: 'Daniel R.', title: 'Reliable', score: 791, badges: 3 },
  { id: 'peer_lena', name: 'Lena M.', title: 'Mentor', score: 780, badges: 4 },
  { id: 'peer_theo', name: 'Theo K.', title: 'Consistent Saver', score: 745, badges: 2 },
];

const INITIAL_GROUPS: InterestGroupItem[] = [
  {
    id: 'grp_shopping',
    name: 'Smart Shopping & Deals',
    topic: 'Shopping',
    description:
      'Compare credit card reward multipliers, track festive sale price history, and share honest reviews before big purchases.',
    createdBy: 'Lena M.',
    memberCount: 342,
    joinedUserIds: [],
    createdAt: new Date(Date.now() - 86400000 * 14).toISOString(),
    threads: [
      {
        id: 'gth_shop_1',
        authorId: 'peer_lena',
        author: 'Lena M.',
        avatar: '/person-lena.png',
        reputationTitle: 'Mentor',
        title: 'Best voucher stacking tricks for electronics & groceries',
        content:
          'Buying gift vouchers via reward portals before checkout consistently saves 4-6% on monthly Blinkit, Amazon, and BigBasket orders without waiting for seasonal sales.',
        helped: 47,
        helpfulUserIds: [],
        replies: 2,
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        replyList: [
          {
            id: 'grep_101',
            authorId: 'peer_daniel',
            author: 'Daniel R.',
            reputationTitle: 'Reliable',
            content: 'Combining instant bank discounts with reward vouchers saved me ₹4,200 on an appliance last month.',
            createdAt: new Date(Date.now() - 86400000).toISOString(),
          },
          {
            id: 'grep_102',
            authorId: 'peer_priya',
            author: 'Priya S.',
            reputationTitle: 'Trusted Lender',
            content: 'Always check price trackers too so discounted MRP isn’t inflated first.',
            createdAt: new Date(Date.now() - 3600000 * 10).toISOString(),
          },
        ],
      },
      {
        id: 'gth_shop_2',
        authorId: 'peer_theo',
        author: 'Theo K.',
        avatar: '/person-theo.png',
        reputationTitle: 'Steady Builder',
        title: '24-hour cooling-off rule for impulse cart items',
        content:
          'Leaving non-essential shopping items in the cart for 24 hours cut my monthly impulse orders by nearly half.',
        helped: 29,
        helpfulUserIds: [],
        replies: 0,
        createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
        replyList: [],
      },
    ],
  },
  {
    id: 'grp_hoteling',
    name: 'Hoteling, Stays & Dining',
    topic: 'Hoteling',
    description:
      'Discuss boutique hotels, loyalty point redemptions, weekend staycations, dining offers, and getting luxury experiences at fair prices.',
    createdBy: 'Rohan M.',
    memberCount: 289,
    joinedUserIds: [],
    createdAt: new Date(Date.now() - 86400000 * 18).toISOString(),
    threads: [
      {
        id: 'gth_hotel_1',
        authorId: 'peer_rohan',
        author: 'Rohan M.',
        avatar: '/person-theo.png',
        reputationTitle: 'Steady Builder',
        title: 'Goa & Coorg boutique stays under ₹6,500/night worth every rupee',
        content:
          'Booking shoulder-season weekdays directly with heritage homestays instead of aggregators got us complimentary breakfast and room upgrades in Coorg.',
        helped: 64,
        helpfulUserIds: [],
        replies: 1,
        createdAt: new Date(Date.now() - 86400000 * 1.5).toISOString(),
        replyList: [
          {
            id: 'grep_201',
            authorId: 'peer_amara',
            author: 'Amara O.',
            reputationTitle: 'Trusted Lender',
            content: 'Direct booking also waives platform convenience fees and gives flexible check-out.',
            createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
          },
        ],
      },
      {
        id: 'gth_hotel_2',
        authorId: 'peer_amara',
        author: 'Amara O.',
        avatar: '/person-amara.png',
        reputationTitle: 'Trusted Lender',
        title: 'Hotel loyalty programs vs cashback cards — what actually pays better?',
        content:
          'For 4-6 trips a year, transferring points to hotel partners gave 1.8x value compared to flat cashback on Bengaluru & Mumbai stays.',
        helped: 38,
        helpfulUserIds: [],
        replies: 0,
        createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
        replyList: [],
      },
    ],
  },
  {
    id: 'grp_stocks',
    name: 'Stocks & Long-Term Investing',
    topic: 'Stocks',
    description:
      'Exchange views on Indian equities, Nifty 50 index SIPs, quarterly earnings, ETFs, asset allocation, and dividend compounding.',
    createdBy: 'Priya S.',
    memberCount: 518,
    joinedUserIds: [],
    createdAt: new Date(Date.now() - 86400000 * 21).toISOString(),
    threads: [
      {
        id: 'gth_stock_1',
        authorId: 'peer_priya',
        author: 'Priya S.',
        avatar: '/person-priya.png',
        reputationTitle: 'Trusted Lender',
        title: 'Core-satellite portfolio split: 70% Index ETFs + 30% direct equities',
        content:
          'Keeping 70% in low-cost Nifty 50 / Nifty Next 50 index funds removed daily chart stress while letting me research 6-8 high-conviction businesses in the remaining 30%.',
        helped: 92,
        helpfulUserIds: [],
        replies: 2,
        createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
        replyList: [
          {
            id: 'grep_301',
            authorId: 'peer_rohan',
            author: 'Rohan M.',
            reputationTitle: 'Steady Builder',
            content: 'Rebalancing once every 6 months keeps sector concentration in check too.',
            createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
          },
          {
            id: 'grep_302',
            authorId: 'peer_lena',
            author: 'Lena M.',
            reputationTitle: 'Mentor',
            content: 'Low expense ratios compound silently over 10+ years.',
            createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
          },
        ],
      },
      {
        id: 'gth_stock_2',
        authorId: 'peer_daniel',
        author: 'Daniel R.',
        avatar: '/person-daniel.png',
        reputationTitle: 'Reliable',
        title: 'How do you handle market dips without pausing SIPs?',
        content:
          'Automating SIP execution two days after salary credit helps treat red weeks as cheaper unit accumulation rather than panic.',
        helped: 51,
        helpfulUserIds: [],
        replies: 0,
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        replyList: [],
      },
    ],
  },
  {
    id: 'grp_travel',
    name: 'Travel & Forex Optimization',
    topic: 'Travel',
    description:
      'Share zero-forex card setups, flight alert tools, rail passes, and real trip budgets across India, Japan, Southeast Asia, and Europe.',
    createdBy: 'Theo K.',
    memberCount: 234,
    joinedUserIds: [],
    createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
    threads: [
      {
        id: 'gth_travel_1',
        authorId: 'peer_theo',
        author: 'Theo K.',
        avatar: '/person-theo.png',
        reputationTitle: 'Steady Builder',
        title: 'Zero-forex markup cards that actually work reliably in Tokyo & Kyoto',
        content:
          'Loaded a Suica card directly in Apple Wallet and paired it with a zero-forex debit card for rural cash ATMs — saved roughly ₹6,000 in conversion spreads.',
        helped: 41,
        helpfulUserIds: [],
        replies: 0,
        createdAt: new Date(Date.now() - 86400000 * 2.5).toISOString(),
        replyList: [],
      },
    ],
  },
  {
    id: 'grp_tech',
    name: 'Tech, Gadgets & Setups',
    topic: 'Tech',
    description:
      'Compare laptops, creator gear, desk setups, SaaS subscriptions, and whether upgrades justify their ROI.',
    createdBy: 'Daniel R.',
    memberCount: 196,
    joinedUserIds: [],
    createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
    threads: [
      {
        id: 'gth_tech_1',
        authorId: 'peer_daniel',
        author: 'Daniel R.',
        avatar: '/person-daniel.png',
        reputationTitle: 'Reliable',
        title: 'Refurbished workstation vs brand-new release — 18-month cost breakdown',
        content:
          'Buying a 1-generation-old M-series laptop saved ₹48,000 upfront, which covered my dual-monitor desk setup with zero EMI.',
        helped: 33,
        helpfulUserIds: [],
        replies: 0,
        createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
        replyList: [],
      },
    ],
  },
  {
    id: 'grp_housing',
    name: 'Renting, Homes & Real Estate',
    topic: 'Housing',
    description:
      'Navigate security deposits, rent vs buy calculations, home loan prepayment schedules, and society maintenance planning.',
    createdBy: 'Amara O.',
    memberCount: 175,
    joinedUserIds: [],
    createdAt: new Date(Date.now() - 86400000 * 16).toISOString(),
    threads: [
      {
        id: 'gth_house_1',
        authorId: 'peer_amara',
        author: 'Amara O.',
        avatar: '/person-amara.png',
        reputationTitle: 'Trusted Lender',
        title: 'Paying just 1 extra EMI per year cuts a 20-year home loan by ~4 years',
        content:
          'Ran an amortization check with our bank: one annual bonus prepayment directly against principal shaves lakhs in long-term interest.',
        helped: 57,
        helpfulUserIds: [],
        replies: 0,
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        replyList: [],
      },
    ],
  },
];

export class CommunityService {
  private static postsStore: CommunityPostItem[] = INITIAL_POSTS.map((p) => ({
    ...p,
    helpfulUserIds: [...p.helpfulUserIds],
    replyList: [...p.replyList],
  }));

  private static groupsStore: InterestGroupItem[] = INITIAL_GROUPS.map((g) => ({
    ...g,
    joinedUserIds: [...g.joinedUserIds],
    threads: g.threads.map((t) => ({
      ...t,
      helpfulUserIds: [...t.helpfulUserIds],
      replyList: [...t.replyList],
    })),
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

  // =========================================================================
  // INTEREST-BASED DISCUSSION GROUPS
  // =========================================================================

  private static formatGroupForUser(group: InterestGroupItem, userId: string) {
    return {
      ...group,
      isJoined: group.joinedUserIds.includes(userId),
      threadsCount: group.threads.length,
      threads: group.threads.map((t) => ({
        ...t,
        isHelpfulByMe: t.helpfulUserIds.includes(userId),
        isAuthor: t.authorId === userId,
      })),
    };
  }

  static async listGroups(userId: string, topic?: string, search?: string) {
    let items = [...this.groupsStore];
    if (topic && topic !== 'All') {
      if (topic === 'Joined') {
        items = items.filter((g) => g.joinedUserIds.includes(userId));
      } else {
        items = items.filter((g) => g.topic.toLowerCase() === topic.toLowerCase());
      }
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.topic.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q)
      );
    }

    return items.map((g) => this.formatGroupForUser(g, userId));
  }

  static async createGroup(userId: string, input: CreateGroupInput) {
    const profile = await this.resolveUserDisplay(userId);
    const newGroup: InterestGroupItem = {
      id: `grp_${randomUUID().slice(0, 8)}`,
      name: input.name,
      topic: input.topic,
      description: input.description,
      createdBy: profile.name,
      memberCount: 1,
      joinedUserIds: [userId],
      threads: [],
      createdAt: new Date().toISOString(),
    };

    this.groupsStore = [newGroup, ...this.groupsStore];
    this.boostReputation(userId, 3);
    return this.formatGroupForUser(newGroup, userId);
  }

  static async toggleJoinGroup(userId: string, groupId: string) {
    const group = this.groupsStore.find((g) => g.id === groupId);
    if (!group) {
      throw new NotFoundError('Interest group not found');
    }

    const joined = group.joinedUserIds.includes(userId);
    if (joined) {
      group.joinedUserIds = group.joinedUserIds.filter((id) => id !== userId);
      group.memberCount = Math.max(1, group.memberCount - 1);
    } else {
      group.joinedUserIds.push(userId);
      group.memberCount += 1;
    }

    return this.formatGroupForUser(group, userId);
  }

  static async createGroupThread(
    userId: string,
    groupId: string,
    input: CreateGroupThreadInput
  ) {
    const group = this.groupsStore.find((g) => g.id === groupId);
    if (!group) {
      throw new NotFoundError('Interest group not found');
    }

    const profile = await this.resolveUserDisplay(userId);
    const thread: GroupThreadItem = {
      id: `gth_${randomUUID().slice(0, 8)}`,
      authorId: userId,
      author: profile.name,
      avatar: '',
      reputationTitle: profile.reputationTitle,
      title: input.title,
      content: input.content,
      helped: 1,
      helpfulUserIds: [userId],
      replies: 0,
      replyList: [],
      createdAt: new Date().toISOString(),
    };

    group.threads = [thread, ...group.threads];
    if (!group.joinedUserIds.includes(userId)) {
      group.joinedUserIds.push(userId);
      group.memberCount += 1;
    }
    this.boostReputation(userId, 2);

    return {
      group: this.formatGroupForUser(group, userId),
      thread: {
        ...thread,
        isHelpfulByMe: true,
        isAuthor: true,
      },
    };
  }

  static async toggleGroupThreadHelpful(userId: string, groupId: string, threadId: string) {
    const group = this.groupsStore.find((g) => g.id === groupId);
    if (!group) throw new NotFoundError('Interest group not found');
    const thread = group.threads.find((t) => t.id === threadId);
    if (!thread) throw new NotFoundError('Discussion thread not found');

    const already = thread.helpfulUserIds.includes(userId);
    if (already) {
      thread.helpfulUserIds = thread.helpfulUserIds.filter((id) => id !== userId);
      thread.helped = Math.max(0, thread.helped - 1);
    } else {
      thread.helpfulUserIds.push(userId);
      thread.helped += 1;
    }

    return {
      group: this.formatGroupForUser(group, userId),
      thread: {
        ...thread,
        isHelpfulByMe: !already,
        isAuthor: thread.authorId === userId,
      },
    };
  }

  static async addGroupThreadReply(
    userId: string,
    groupId: string,
    threadId: string,
    input: CreateGroupThreadReplyInput
  ) {
    const group = this.groupsStore.find((g) => g.id === groupId);
    if (!group) throw new NotFoundError('Interest group not found');
    const thread = group.threads.find((t) => t.id === threadId);
    if (!thread) throw new NotFoundError('Discussion thread not found');

    const profile = await this.resolveUserDisplay(userId);
    const reply: PostReplyItem = {
      id: `grep_${randomUUID().slice(0, 8)}`,
      authorId: userId,
      author: profile.name,
      reputationTitle: profile.reputationTitle,
      content: input.content,
      createdAt: new Date().toISOString(),
    };

    thread.replyList = [...thread.replyList, reply];
    thread.replies = thread.replyList.length;
    if (!group.joinedUserIds.includes(userId)) {
      group.joinedUserIds.push(userId);
      group.memberCount += 1;
    }
    this.boostReputation(userId, 1);

    return {
      group: this.formatGroupForUser(group, userId),
      thread: {
        ...thread,
        isHelpfulByMe: thread.helpfulUserIds.includes(userId),
        isAuthor: thread.authorId === userId,
      },
      reply,
    };
  }

  static async deleteGroupThread(userId: string, groupId: string, threadId: string) {
    const group = this.groupsStore.find((g) => g.id === groupId);
    if (!group) throw new NotFoundError('Interest group not found');
    const thread = group.threads.find((t) => t.id === threadId);
    if (!thread) throw new NotFoundError('Discussion thread not found');
    if (thread.authorId !== userId) {
      throw new ForbiddenError('You can only delete your own discussion threads');
    }

    group.threads = group.threads.filter((t) => t.id !== threadId);
    return this.formatGroupForUser(group, userId);
  }

  static async getOverview(userId: string) {
    const [posts, groups, lendingRequests, circles, leaderboard] = await Promise.all([
      this.listPosts(userId),
      this.listGroups(userId),
      this.listPoolRequests(userId),
      this.listCircles(userId),
      this.getLeaderboard(userId),
    ]);

    return {
      posts,
      groups,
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
