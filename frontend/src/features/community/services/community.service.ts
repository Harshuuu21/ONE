import { AuthApi } from '@/features/authentication/services/authApi';
import { AuthService } from '@/services/auth.service';
import type {
  CommunityOverview,
  CommunityPost,
  CommunityReply,
  CreateBorrowRequestPayload,
  CreateCirclePayload,
  CreateGroupPayload,
  CreateGroupThreadPayload,
  CreatePostPayload,
  GroupThread,
  InterestGroup,
  LendingRequestItem,
  SavingsCircle,
} from '../types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const LOCAL_CACHE_KEY = 'one_community_state_v2';

function getCurrentUserProfile() {
  const stored = AuthService.getStoredUser();
  const fullName = stored
    ? `${stored.firstName || ''} ${stored.lastName || ''}`.trim() || 'Harsh Bajaj'
    : 'Harsh Bajaj';
  return {
    id: stored?.id || 'usr_demo_active',
    name: fullName,
    reputationScore: stored?.reputationScore || 824,
    reputationTitle: stored?.reputationTitle || 'Steady Builder',
  };
}

function buildDefaultGroups(): InterestGroup[] {
  return [
    {
      id: 'grp_shopping',
      name: 'Smart Shopping & Deals',
      topic: 'Shopping',
      description:
        'Compare credit card reward multipliers, track festive sale price history, and share honest reviews before big purchases.',
      createdBy: 'Lena M.',
      memberCount: 342,
      isJoined: false,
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
          isHelpfulByMe: false,
          isAuthor: false,
          replies: 2,
          createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
          replyList: [
            {
              id: 'grep_101',
              authorId: 'peer_daniel',
              author: 'Daniel R.',
              reputationTitle: 'Reliable',
              content:
                'Combining instant bank discounts with reward vouchers saved me ₹4,200 on an appliance last month.',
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
          isHelpfulByMe: false,
          isAuthor: false,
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
      isJoined: false,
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
          isHelpfulByMe: false,
          isAuthor: false,
          replies: 1,
          createdAt: new Date(Date.now() - 86400000 * 1.5).toISOString(),
          replyList: [
            {
              id: 'grep_201',
              authorId: 'peer_amara',
              author: 'Amara O.',
              reputationTitle: 'Trusted Lender',
              content:
                'Direct booking also waives platform convenience fees and gives flexible check-out.',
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
          isHelpfulByMe: false,
          isAuthor: false,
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
      isJoined: false,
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
          isHelpfulByMe: false,
          isAuthor: false,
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
          isHelpfulByMe: false,
          isAuthor: false,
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
      isJoined: false,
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
          isHelpfulByMe: false,
          isAuthor: false,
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
      isJoined: false,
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
          isHelpfulByMe: false,
          isAuthor: false,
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
      isJoined: false,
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
          isHelpfulByMe: false,
          isAuthor: false,
          replies: 0,
          createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
          replyList: [],
        },
      ],
    },
  ];
}

function buildDefaultOverview(): CommunityOverview {
  const me = getCurrentUserProfile();
  const basePeers = [
    { id: 'peer_priya', name: 'Priya S.', title: 'Trusted Lender', score: 868, badges: 4 },
    { id: 'peer_rohan', name: 'Rohan M.', title: 'Steady Builder', score: 812, badges: 3 },
    { id: 'peer_daniel', name: 'Daniel R.', title: 'Reliable', score: 791, badges: 3 },
    { id: 'peer_lena', name: 'Lena M.', title: 'Mentor', score: 780, badges: 4 },
    { id: 'peer_theo', name: 'Theo K.', title: 'Consistent Saver', score: 745, badges: 2 },
  ];

  const entries = [
    ...basePeers.map((p) => ({ ...p, isCurrentUser: false })),
    {
      id: me.id,
      name: `${me.name} (You)`,
      title: me.reputationTitle,
      score: me.reputationScore,
      badges: 3,
      isCurrentUser: true,
    },
  ]
    .sort((a, b) => b.score - a.score)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  const meEntry = entries.find((e) => e.isCurrentUser) || entries[0];

  return {
    posts: [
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
        isHelpfulByMe: false,
        isAuthor: false,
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
        isHelpfulByMe: false,
        isAuthor: false,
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
        isHelpfulByMe: false,
        isAuthor: false,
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
        isHelpfulByMe: false,
        isAuthor: false,
        replyList: [],
        createdAt: new Date(Date.now() - 86400000 * 9).toISOString(),
      },
    ],
    lendingRequests: [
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
        story:
          'A commercial fit-out contract came through and requires specialized power tools upfront. Repaying across 4 monthly installments once the first milestone invoice clears.',
        termMonths: 4,
        interestRate: 4.5,
        backers: 7,
        status: 'PENDING',
        isOwnRequest: false,
        myContribution: 0,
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
        story:
          'One accredited exam stands between me and a senior ICU nursing grade that increases monthly take-home pay by 22%. Repaying in 3 months.',
        termMonths: 3,
        interestRate: 3.5,
        backers: 3,
        status: 'PENDING',
        isOwnRequest: false,
        myContribution: 0,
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
        story:
          'Eliminating grid downtime during client video editing sprints. Fixed monthly repayments auto-scheduled from recurring retainer payouts.',
        termMonths: 6,
        interestRate: 4.0,
        backers: 5,
        status: 'PENDING',
        isOwnRequest: false,
        myContribution: 0,
      },
    ],
    lendingSummary: {
      trustCircle: 14,
      activelyBacking: 2,
      totalBacked: 18500,
      onTimeRate: 100,
    },
    circles: [
      {
        id: 'circle_1',
        name: 'Bengaluru Tech Wealth Syndicate',
        description:
          'Engineers and product builders collaborating on liquid reserves, tax harvesting, and high-yield goal pools.',
        category: 'Wealth Building',
        adminName: 'Vikram Sen',
        memberCount: 16,
        isJoined: true,
        membersSnapshot: [
          { id: 'm1', name: 'Vikram Sen', role: 'ADMIN', totalContributed: 65000 },
          { id: 'm2', name: 'Neha Deshmukh', role: 'MODERATOR', totalContributed: 52000 },
          { id: 'm3', name: 'Karan Malhotra', role: 'MEMBER', totalContributed: 38000 },
          { id: me.id, name: `${me.name} (You)`, role: 'MEMBER', totalContributed: 25000 },
        ],
        sharedGoal: 'Collective High-Yield Liquid Buffer',
        targetAmount: 500000,
        totalContributions: 285000,
        progress: 57,
        contributions: [
          {
            id: 'cc_1',
            contributorName: 'You',
            isUserContribution: true,
            amount: 10000,
            date: new Date(Date.now() - 86400000 * 3).toISOString(),
            note: 'Monthly syndicate pledge',
          },
          {
            id: 'cc_2',
            contributorName: 'Neha Deshmukh',
            isUserContribution: false,
            amount: 15000,
            date: new Date(Date.now() - 86400000 * 5).toISOString(),
            note: 'Automated circle debit',
          },
        ],
      },
      {
        id: 'circle_2',
        name: 'Global Nomads Travel Fund',
        description:
          'Travel-focused savers pooling shared group flight alerts, villa deposits, and seasonal trip funds.',
        category: 'Travel',
        adminName: 'Rohan Mehra',
        memberCount: 11,
        isJoined: false,
        membersSnapshot: [
          { id: 'm4', name: 'Rohan Mehra', role: 'ADMIN', totalContributed: 48000 },
          { id: 'm5', name: 'Pooja Varma', role: 'MEMBER', totalContributed: 32000 },
        ],
        sharedGoal: 'Japan Autumn Collaborative Retreat',
        targetAmount: 300000,
        totalContributions: 145000,
        progress: 48.3,
        contributions: [
          {
            id: 'cc_3',
            contributorName: 'Rohan Mehra',
            isUserContribution: false,
            amount: 20000,
            date: new Date(Date.now() - 86400000 * 4).toISOString(),
            note: 'Group rail pass deposit',
          },
        ],
      },
    ],
    groups: buildDefaultGroups(),
    leaderboard: {
      entries,
      myRank: meEntry.rank,
      myScore: meEntry.score,
      myPercentile: Math.max(5, Math.round((meEntry.rank / entries.length) * 25)),
    },
  };
}

function readLocalCache(): CommunityOverview {
  if (typeof window === 'undefined') return buildDefaultOverview();
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CommunityOverview;
      if (parsed && Array.isArray(parsed.posts) && Array.isArray(parsed.lendingRequests)) {
        parsed.posts = parsed.posts.map((p) => ({
          ...p,
          replyList: Array.isArray(p.replyList) ? p.replyList : [],
          replies: Array.isArray(p.replyList) ? p.replyList.length : p.replies || 0,
        }));
        parsed.groups =
          Array.isArray(parsed.groups) && parsed.groups.length > 0
            ? parsed.groups.map((g) => ({
                ...g,
                threads: Array.isArray(g.threads)
                  ? g.threads.map((t) => ({
                      ...t,
                      replyList: Array.isArray(t.replyList) ? t.replyList : [],
                      replies: Array.isArray(t.replyList) ? t.replyList.length : t.replies || 0,
                    }))
                  : [],
              }))
            : buildDefaultGroups();
        return parsed;
      }
    }
  } catch {
    // ignore corrupt cache
  }
  const initial = buildDefaultOverview();
  writeLocalCache(initial);
  return initial;
}

function mergeServerWithLocal(server: CommunityOverview, local: CommunityOverview): CommunityOverview {
  // Preserve any local-only posts (created offline/demo mode)
  const serverPostIds = new Set(server.posts.map((p) => p.id));
  const localOnlyPosts = local.posts.filter(
    (p) => p.id.startsWith('post_local_') && !serverPostIds.has(p.id)
  );

  // Merge local replies & helpful toggles onto matching posts
  const localPostMap = new Map(local.posts.map((p) => [p.id, p]));
  const mergedServerPosts = server.posts.map((sp) => {
    const lp = localPostMap.get(sp.id);
    if (!lp) return sp;
    const serverReplyIds = new Set((sp.replyList || []).map((r) => r.id));
    const localOnlyReplies = (lp.replyList || []).filter(
      (r) => r.id.startsWith('rep_local_') && !serverReplyIds.has(r.id)
    );
    const mergedReplies = [...(sp.replyList || []), ...localOnlyReplies];
    return {
      ...sp,
      replyList: mergedReplies,
      replies: mergedReplies.length,
      helped: Math.max(sp.helped, lp.helped),
      isHelpfulByMe: Boolean(sp.isHelpfulByMe || lp.isHelpfulByMe),
    };
  });

  // Merge local groups, threads, and thread replies
  const serverGroups = server.groups || [];
  const localGroups = local.groups || [];
  const serverGroupIds = new Set(serverGroups.map((g) => g.id));
  const localOnlyGroups = localGroups.filter(
    (g) => g.id.startsWith('grp_local_') && !serverGroupIds.has(g.id)
  );
  const localGroupMap = new Map(localGroups.map((g) => [g.id, g]));
  const mergedServerGroups = serverGroups.map((sg) => {
    const lg = localGroupMap.get(sg.id);
    if (!lg) return sg;
    const serverThreadIds = new Set((sg.threads || []).map((t) => t.id));
    const localOnlyThreads = (lg.threads || []).filter(
      (t) => t.id.startsWith('gth_local_') && !serverThreadIds.has(t.id)
    );
    const localThreadMap = new Map((lg.threads || []).map((t) => [t.id, t]));
    const mergedThreads = (sg.threads || []).map((st) => {
      const lt = localThreadMap.get(st.id);
      if (!lt) return st;
      const serverReplyIds = new Set((st.replyList || []).map((r) => r.id));
      const localOnlyReplies = (lt.replyList || []).filter(
        (r) => r.id.startsWith('grep_local_') && !serverReplyIds.has(r.id)
      );
      const mergedReplies = [...(st.replyList || []), ...localOnlyReplies];
      return {
        ...st,
        replyList: mergedReplies,
        replies: mergedReplies.length,
        helped: Math.max(st.helped, lt.helped),
        isHelpfulByMe: Boolean(st.isHelpfulByMe || lt.isHelpfulByMe),
      };
    });

    return {
      ...sg,
      isJoined: lg.isJoined ?? sg.isJoined,
      memberCount: Math.max(sg.memberCount, lg.memberCount),
      threads: [...localOnlyThreads, ...mergedThreads],
    };
  });

  // Preserve local-only lending requests and circle creations
  const serverReqIds = new Set(server.lendingRequests.map((r) => r.id));
  const localOnlyReqs = local.lendingRequests.filter(
    (r) => r.id.startsWith('lend_local_') && !serverReqIds.has(r.id)
  );
  const localReqMap = new Map(local.lendingRequests.map((r) => [r.id, r]));
  const mergedServerReqs = server.lendingRequests.map((sr) => {
    const lr = localReqMap.get(sr.id);
    if (!lr || (lr.myContribution || 0) <= (sr.myContribution || 0)) return sr;
    return lr;
  });

  const serverCircleIds = new Set(server.circles.map((c) => c.id));
  const localOnlyCircles = local.circles.filter(
    (c) => c.id.startsWith('circle_local_') && !serverCircleIds.has(c.id)
  );
  const localCircleMap = new Map(local.circles.map((c) => [c.id, c]));
  const mergedServerCircles = server.circles.map((sc) => {
    const lc = localCircleMap.get(sc.id);
    if (!lc) return sc;
    return lc.totalContributions > sc.totalContributions ? lc : sc;
  });

  return {
    ...server,
    posts: [...localOnlyPosts, ...mergedServerPosts],
    groups: [...localOnlyGroups, ...mergedServerGroups],
    lendingRequests: [...localOnlyReqs, ...mergedServerReqs],
    lendingSummary:
      local.lendingSummary.totalBacked > server.lendingSummary.totalBacked
        ? local.lendingSummary
        : server.lendingSummary,
    circles: [...localOnlyCircles, ...mergedServerCircles],
    leaderboard:
      local.leaderboard.myScore > server.leaderboard.myScore
        ? local.leaderboard
        : server.leaderboard,
  };
}

function writeLocalCache(state: CommunityOverview) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function recomputeLeaderboard(state: CommunityOverview, scoreBoost = 0): CommunityOverview {
  const updatedEntries = state.leaderboard.entries
    .map((entry) =>
      entry.isCurrentUser ? { ...entry, score: Math.min(1000, entry.score + scoreBoost) } : entry
    )
    .sort((a, b) => b.score - a.score)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  const meEntry = updatedEntries.find((e) => e.isCurrentUser) || updatedEntries[0];
  return {
    ...state,
    leaderboard: {
      entries: updatedEntries,
      myRank: meEntry.rank,
      myScore: meEntry.score,
      myPercentile: Math.max(5, Math.round((meEntry.rank / Math.max(1, updatedEntries.length)) * 25)),
    },
  };
}

export class CommunityService {
  private static getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = AuthApi.getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  static getCachedOverview(): CommunityOverview {
    return readLocalCache();
  }

  static async getOverview(): Promise<CommunityOverview> {
    const local = readLocalCache();
    try {
      const res = await fetch(`${API_BASE}/community/overview`, {
        headers: this.getHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const merged = mergeServerWithLocal(json.data, local);
          writeLocalCache(merged);
          return merged;
        }
      }
    } catch {
      // fall through to local cache
    }
    return local;
  }

  static async createPost(payload: CreatePostPayload): Promise<CommunityPost> {
    try {
      const res = await fetch(`${API_BASE}/community/posts`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const state = readLocalCache();
          state.posts = [json.data, ...state.posts];
          writeLocalCache(recomputeLeaderboard(state, 2));
          return json.data;
        }
      }
    } catch {
      // offline fallback
    }

    const me = getCurrentUserProfile();
    const newPost: CommunityPost = {
      id: `post_local_${Date.now()}`,
      authorId: me.id,
      author: me.name,
      reputationTitle: me.reputationTitle,
      topic: payload.topic,
      title: payload.title,
      excerpt: payload.excerpt,
      replies: 0,
      helped: 1,
      isHelpfulByMe: true,
      isAuthor: true,
      replyList: [],
      createdAt: new Date().toISOString(),
    };

    const state = readLocalCache();
    state.posts = [newPost, ...state.posts];
    writeLocalCache(recomputeLeaderboard(state, 2));
    return newPost;
  }

  static async toggleHelpful(postId: string): Promise<CommunityPost | null> {
    try {
      const res = await fetch(`${API_BASE}/community/posts/${postId}/helpful`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const state = readLocalCache();
          state.posts = state.posts.map((p) => (p.id === postId ? json.data : p));
          writeLocalCache(state);
          return json.data;
        }
      }
    } catch {
      // offline fallback
    }

    const state = readLocalCache();
    let updated: CommunityPost | null = null;
    state.posts = state.posts.map((p) => {
      if (p.id !== postId) return p;
      const nextHelpful = !p.isHelpfulByMe;
      updated = {
        ...p,
        isHelpfulByMe: nextHelpful,
        helped: Math.max(0, p.helped + (nextHelpful ? 1 : -1)),
      };
      return updated;
    });
    writeLocalCache(state);
    return updated;
  }

  static async addReply(
    postId: string,
    content: string
  ): Promise<{ post: CommunityPost; reply: CommunityReply; synced: boolean } | null> {
    try {
      const res = await fetch(`${API_BASE}/community/posts/${postId}/replies`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data?.post) {
          const state = readLocalCache();
          state.posts = state.posts.map((p) => (p.id === postId ? json.data.post : p));
          writeLocalCache(recomputeLeaderboard(state, 1));
          return { ...json.data, synced: true };
        }
      }
    } catch {
      // offline fallback
    }

    const me = getCurrentUserProfile();
    const reply: CommunityReply = {
      id: `rep_local_${Date.now()}`,
      authorId: me.id,
      author: me.name,
      reputationTitle: me.reputationTitle,
      content,
      createdAt: new Date().toISOString(),
    };

    const state = readLocalCache();
    let updatedPost: CommunityPost | null = null;
    state.posts = state.posts.map((p) => {
      if (p.id !== postId) return p;
      const replyList = [...(p.replyList || []), reply];
      updatedPost = {
        ...p,
        replyList,
        replies: replyList.length,
      };
      return updatedPost;
    });

    if (!updatedPost) return null;
    writeLocalCache(recomputeLeaderboard(state, 1));
    return { post: updatedPost, reply, synced: false };
  }

  static async deletePost(postId: string): Promise<boolean> {
    try {
      await fetch(`${API_BASE}/community/posts/${postId}`, {
        method: 'DELETE',
        headers: this.getHeaders(),
        credentials: 'include',
      });
    } catch {
      // offline fallback
    }

    const state = readLocalCache();
    state.posts = state.posts.filter((p) => p.id !== postId);
    writeLocalCache(state);
    return true;
  }

  static async createBorrowRequest(payload: CreateBorrowRequestPayload): Promise<LendingRequestItem> {
    try {
      const res = await fetch(`${API_BASE}/community/request`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const state = readLocalCache();
          state.lendingRequests = [json.data, ...state.lendingRequests];
          writeLocalCache(state);
          return json.data;
        }
      }
    } catch {
      // offline fallback
    }

    const me = getCurrentUserProfile();
    const item: LendingRequestItem = {
      id: `lend_local_${Date.now()}`,
      userId: me.id,
      name: me.name,
      reputation: me.reputationScore,
      reputationTitle: me.reputationTitle,
      amount: payload.amount,
      funded: 0,
      reason: payload.reason,
      story:
        payload.story ||
        `Community-backed ${payload.termMonths}-month micro-loan at ${payload.interestRate ?? 4.5}% APR.`,
      termMonths: payload.termMonths,
      interestRate: payload.interestRate ?? 4.5,
      backers: 0,
      status: 'PENDING',
      isOwnRequest: true,
      myContribution: 0,
      createdAt: new Date().toISOString(),
    };

    const state = readLocalCache();
    state.lendingRequests = [item, ...state.lendingRequests];
    writeLocalCache(state);
    return item;
  }

  static async backRequest(requestId: string, amount: number): Promise<LendingRequestItem | null> {
    try {
      const res = await fetch(`${API_BASE}/community/request/${requestId}/contribute`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify({ amount }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const state = readLocalCache();
          state.lendingRequests = state.lendingRequests.map((r) =>
            r.id === requestId ? json.data : r
          );
          state.lendingSummary = {
            ...state.lendingSummary,
            activelyBacking: state.lendingSummary.activelyBacking + 1,
            totalBacked: state.lendingSummary.totalBacked + amount,
          };
          writeLocalCache(recomputeLeaderboard(state, 4));
          return json.data;
        }
      }
    } catch {
      // offline fallback
    }

    const state = readLocalCache();
    let updated: LendingRequestItem | null = null;
    let appliedAmount = amount;
    state.lendingRequests = state.lendingRequests.map((r) => {
      if (r.id !== requestId) return r;
      const remaining = Math.max(0, r.amount - r.funded);
      appliedAmount = remaining > 0 ? Math.min(amount, remaining) : amount;
      const newFunded = r.funded + appliedAmount;
      updated = {
        ...r,
        funded: newFunded,
        backers: r.backers + 1,
        status: newFunded >= r.amount ? 'FUNDED' : 'PENDING',
        myContribution: (r.myContribution || 0) + appliedAmount,
      };
      return updated;
    });

    if (!updated) return null;
    state.lendingSummary = {
      ...state.lendingSummary,
      trustCircle: state.lendingSummary.trustCircle + 1,
      activelyBacking: state.lendingSummary.activelyBacking + 1,
      totalBacked: state.lendingSummary.totalBacked + appliedAmount,
    };
    writeLocalCache(recomputeLeaderboard(state, 4));
    return updated;
  }

  static async cancelRequest(requestId: string): Promise<boolean> {
    try {
      await fetch(`${API_BASE}/community/request/${requestId}`, {
        method: 'DELETE',
        headers: this.getHeaders(),
        credentials: 'include',
      });
    } catch {
      // offline fallback
    }

    const state = readLocalCache();
    state.lendingRequests = state.lendingRequests.filter((r) => r.id !== requestId);
    writeLocalCache(state);
    return true;
  }

  static async createCircle(payload: CreateCirclePayload): Promise<SavingsCircle> {
    try {
      const res = await fetch(`${API_BASE}/community/circles`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const state = readLocalCache();
          state.circles = [json.data, ...state.circles];
          writeLocalCache(recomputeLeaderboard(state, 3));
          return json.data;
        }
      }
    } catch {
      // offline fallback
    }

    const me = getCurrentUserProfile();
    const circle: SavingsCircle = {
      id: `circle_local_${Date.now()}`,
      name: payload.name,
      category: payload.category,
      description: payload.description,
      adminName: me.name,
      memberCount: 1,
      isJoined: true,
      membersSnapshot: [
        { id: me.id, name: `${me.name} (You)`, role: 'ADMIN', totalContributed: 0 },
      ],
      sharedGoal: payload.sharedGoal,
      targetAmount: payload.targetAmount,
      totalContributions: 0,
      progress: 0,
      contributions: [],
    };

    const state = readLocalCache();
    state.circles = [circle, ...state.circles];
    writeLocalCache(recomputeLeaderboard(state, 3));
    return circle;
  }

  static async toggleJoinCircle(circleId: string): Promise<SavingsCircle | null> {
    try {
      const res = await fetch(`${API_BASE}/community/circles/${circleId}/join`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const state = readLocalCache();
          state.circles = state.circles.map((c) => (c.id === circleId ? json.data : c));
          writeLocalCache(state);
          return json.data;
        }
      }
    } catch {
      // offline fallback
    }

    const state = readLocalCache();
    let updated: SavingsCircle | null = null;
    state.circles = state.circles.map((c) => {
      if (c.id !== circleId) return c;
      const nextJoined = !c.isJoined;
      updated = {
        ...c,
        isJoined: nextJoined,
        memberCount: Math.max(1, c.memberCount + (nextJoined ? 1 : -1)),
      };
      return updated;
    });
    writeLocalCache(state);
    return updated;
  }

  static async contributeToCircle(
    circleId: string,
    amount: number,
    note?: string
  ): Promise<SavingsCircle | null> {
    try {
      const res = await fetch(`${API_BASE}/community/circles/${circleId}/contribute`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify({ amount, note }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const state = readLocalCache();
          state.circles = state.circles.map((c) => (c.id === circleId ? json.data : c));
          writeLocalCache(recomputeLeaderboard(state, 3));
          return json.data;
        }
      }
    } catch {
      // offline fallback
    }

    const state = readLocalCache();
    let updated: SavingsCircle | null = null;
    state.circles = state.circles.map((c) => {
      if (c.id !== circleId) return c;
      const newTotal = c.totalContributions + amount;
      const newProgress =
        c.targetAmount > 0
          ? Math.min(100, Math.round((newTotal / c.targetAmount) * 1000) / 10)
          : 0;
      updated = {
        ...c,
        isJoined: true,
        totalContributions: newTotal,
        progress: newProgress,
        contributions: [
          {
            id: `cc_local_${Date.now()}`,
            contributorName: 'You',
            isUserContribution: true,
            amount,
            date: new Date().toISOString(),
            note: note || 'Circle contribution',
          },
          ...(c.contributions || []),
        ],
      };
      return updated;
    });
    writeLocalCache(recomputeLeaderboard(state, 3));
    return updated;
  }

  // =========================================================================
  // INTEREST-BASED DISCUSSION GROUPS
  // =========================================================================

  static async createGroup(payload: CreateGroupPayload): Promise<InterestGroup> {
    try {
      const res = await fetch(`${API_BASE}/community/groups`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const state = readLocalCache();
          state.groups = [json.data, ...(state.groups || [])];
          writeLocalCache(recomputeLeaderboard(state, 3));
          return json.data;
        }
      }
    } catch {
      // offline fallback
    }

    const me = getCurrentUserProfile();
    const newGroup: InterestGroup = {
      id: `grp_local_${Date.now()}`,
      name: payload.name,
      topic: payload.topic,
      description: payload.description,
      createdBy: me.name,
      memberCount: 1,
      isJoined: true,
      threads: [],
      createdAt: new Date().toISOString(),
    };

    const state = readLocalCache();
    state.groups = [newGroup, ...(state.groups || [])];
    writeLocalCache(recomputeLeaderboard(state, 3));
    return newGroup;
  }

  static async toggleJoinGroup(groupId: string): Promise<InterestGroup | null> {
    try {
      const res = await fetch(`${API_BASE}/community/groups/${groupId}/join`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const state = readLocalCache();
          state.groups = (state.groups || []).map((g) => (g.id === groupId ? json.data : g));
          writeLocalCache(state);
          return json.data;
        }
      }
    } catch {
      // offline fallback
    }

    const state = readLocalCache();
    let updated: InterestGroup | null = null;
    state.groups = (state.groups || []).map((g) => {
      if (g.id !== groupId) return g;
      const nextJoined = !g.isJoined;
      updated = {
        ...g,
        isJoined: nextJoined,
        memberCount: Math.max(1, g.memberCount + (nextJoined ? 1 : -1)),
      };
      return updated;
    });
    writeLocalCache(state);
    return updated;
  }

  static async createGroupThread(
    groupId: string,
    payload: CreateGroupThreadPayload
  ): Promise<InterestGroup | null> {
    try {
      const res = await fetch(`${API_BASE}/community/groups/${groupId}/threads`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data?.group) {
          const state = readLocalCache();
          state.groups = (state.groups || []).map((g) =>
            g.id === groupId ? json.data.group : g
          );
          writeLocalCache(recomputeLeaderboard(state, 2));
          return json.data.group;
        }
      }
    } catch {
      // offline fallback
    }

    const me = getCurrentUserProfile();
    const thread: GroupThread = {
      id: `gth_local_${Date.now()}`,
      authorId: me.id,
      author: me.name,
      reputationTitle: me.reputationTitle,
      title: payload.title,
      content: payload.content,
      helped: 1,
      isHelpfulByMe: true,
      isAuthor: true,
      replies: 0,
      replyList: [],
      createdAt: new Date().toISOString(),
    };

    const state = readLocalCache();
    let updatedGroup: InterestGroup | null = null;
    state.groups = (state.groups || []).map((g) => {
      if (g.id !== groupId) return g;
      updatedGroup = {
        ...g,
        isJoined: true,
        memberCount: g.isJoined ? g.memberCount : g.memberCount + 1,
        threads: [thread, ...(g.threads || [])],
      };
      return updatedGroup;
    });
    writeLocalCache(recomputeLeaderboard(state, 2));
    return updatedGroup;
  }

  static async toggleGroupThreadHelpful(
    groupId: string,
    threadId: string
  ): Promise<InterestGroup | null> {
    try {
      const res = await fetch(
        `${API_BASE}/community/groups/${groupId}/threads/${threadId}/helpful`,
        {
          method: 'POST',
          headers: this.getHeaders(),
          credentials: 'include',
        }
      );
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data?.group) {
          const state = readLocalCache();
          state.groups = (state.groups || []).map((g) =>
            g.id === groupId ? json.data.group : g
          );
          writeLocalCache(state);
          return json.data.group;
        }
      }
    } catch {
      // offline fallback
    }

    const state = readLocalCache();
    let updatedGroup: InterestGroup | null = null;
    state.groups = (state.groups || []).map((g) => {
      if (g.id !== groupId) return g;
      updatedGroup = {
        ...g,
        threads: (g.threads || []).map((t) => {
          if (t.id !== threadId) return t;
          const next = !t.isHelpfulByMe;
          return {
            ...t,
            isHelpfulByMe: next,
            helped: Math.max(0, t.helped + (next ? 1 : -1)),
          };
        }),
      };
      return updatedGroup;
    });
    writeLocalCache(state);
    return updatedGroup;
  }

  static async addGroupThreadReply(
    groupId: string,
    threadId: string,
    content: string
  ): Promise<InterestGroup | null> {
    try {
      const res = await fetch(
        `${API_BASE}/community/groups/${groupId}/threads/${threadId}/replies`,
        {
          method: 'POST',
          headers: this.getHeaders(),
          credentials: 'include',
          body: JSON.stringify({ content }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data?.group) {
          const state = readLocalCache();
          state.groups = (state.groups || []).map((g) =>
            g.id === groupId ? json.data.group : g
          );
          writeLocalCache(recomputeLeaderboard(state, 1));
          return json.data.group;
        }
      }
    } catch {
      // offline fallback
    }

    const me = getCurrentUserProfile();
    const reply: CommunityReply = {
      id: `grep_local_${Date.now()}`,
      authorId: me.id,
      author: me.name,
      reputationTitle: me.reputationTitle,
      content,
      createdAt: new Date().toISOString(),
    };

    const state = readLocalCache();
    let updatedGroup: InterestGroup | null = null;
    state.groups = (state.groups || []).map((g) => {
      if (g.id !== groupId) return g;
      updatedGroup = {
        ...g,
        isJoined: true,
        memberCount: g.isJoined ? g.memberCount : g.memberCount + 1,
        threads: (g.threads || []).map((t) => {
          if (t.id !== threadId) return t;
          const replyList = [...(t.replyList || []), reply];
          return {
            ...t,
            replyList,
            replies: replyList.length,
          };
        }),
      };
      return updatedGroup;
    });
    writeLocalCache(recomputeLeaderboard(state, 1));
    return updatedGroup;
  }

  static async deleteGroupThread(groupId: string, threadId: string): Promise<InterestGroup | null> {
    try {
      await fetch(`${API_BASE}/community/groups/${groupId}/threads/${threadId}`, {
        method: 'DELETE',
        headers: this.getHeaders(),
        credentials: 'include',
      });
    } catch {
      // offline fallback
    }

    const state = readLocalCache();
    let updatedGroup: InterestGroup | null = null;
    state.groups = (state.groups || []).map((g) => {
      if (g.id !== groupId) return g;
      updatedGroup = {
        ...g,
        threads: (g.threads || []).filter((t) => t.id !== threadId),
      };
      return updatedGroup;
    });
    writeLocalCache(state);
    return updatedGroup;
  }

  /**
   * Backwards-compatible helper used by BorrowingRequest standalone component
   */
  static async submitBorrowRequest(amount: number, purpose: string): Promise<boolean> {
    await this.createBorrowRequest({
      amount,
      reason: purpose,
      termMonths: 3,
      interestRate: 4.5,
    });
    return true;
  }
}
