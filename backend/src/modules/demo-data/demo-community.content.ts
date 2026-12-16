/** Sandbox community content, written by simulated members. Names carry a "(Demo)" label in the app. */
export interface DemoReply {
  id: string;
  author: string;
  content: string;
  hoursAgo: number;
}

export interface DemoPost {
  id: string;
  author: string;
  topic?: string;
  title: string;
  content: string;
  hoursAgo: number;
  replies: DemoReply[];
}

interface DemoGroup {
  id: string;
  name: string;
  topic: string;
  description: string;
  creator: string;
  hoursAgo: number;
  threads: DemoPost[];
}

export const DEMO_PEERS = [
  {
    key: 'lena',
    firstName: 'Lena',
    lastName: 'Menon',
    avatarUrl: '/person-lena.png',
    dimensions: { contribution: 50, reliability: 60, knowledge: 80, engagement: 60, collaboration: 60, leadership: 40, moderation: 0 },
  },
  {
    key: 'priya',
    firstName: 'Priya',
    lastName: 'Sharma',
    avatarUrl: '/person-priya.png',
    dimensions: { contribution: 80, reliability: 85, knowledge: 60, engagement: 50, collaboration: 55, leadership: 40, moderation: 0 },
  },
  {
    key: 'rohan',
    firstName: 'Rohan',
    lastName: 'Mehra',
    avatarUrl: '/person-theo.png',
    dimensions: { contribution: 45, reliability: 75, knowledge: 40, engagement: 45, collaboration: 40, leadership: 40, moderation: 0 },
  },
  {
    key: 'daniel',
    firstName: 'Daniel',
    lastName: 'Rao',
    avatarUrl: '/person-daniel.png',
    dimensions: { contribution: 40, reliability: 70, knowledge: 35, engagement: 40, collaboration: 45, leadership: 30, moderation: 0 },
  },
  {
    key: 'theo',
    firstName: 'Theo',
    lastName: 'Kurian',
    avatarUrl: '/person-theo.png',
    dimensions: { contribution: 25, reliability: 60, knowledge: 45, engagement: 50, collaboration: 35, leadership: 25, moderation: 0 },
  },
  {
    key: 'amara',
    firstName: 'Amara',
    lastName: 'Oberoi',
    avatarUrl: '/person-amara.png',
    dimensions: { contribution: 70, reliability: 65, knowledge: 40, engagement: 35, collaboration: 50, leadership: 30, moderation: 0 },
  },
];

export const DEMO_POSTS: DemoPost[] = [
  {
    id: 'post_1',
    author: 'lena',
    topic: 'Mindset',
    title: 'How I stopped feeling guilt every time I spent money',
    content: 'Naming a dedicated discretionary budget changed everything. Giving myself permission to spend within clear guardrails made me far more consistent with saving on everything else.',
    hoursAgo: 72,
    replies: [
      {
        id: 'rep_101',
        author: 'theo',
        content: 'Moving discretionary money into a separate sub-account on payday worked wonders for me too.',
        hoursAgo: 48
      },
      {
        id: 'rep_102',
        author: 'priya',
        content: 'Zero-guilt budgeting is underrated. Consistency beats strictness every single time.',
        hoursAgo: 24
      }
    ]
  },
  {
    id: 'post_2',
    author: 'theo',
    topic: 'Goals',
    title: 'Funding an international trip without credit card debt',
    content: 'I split the full trip estimate into a small weekly transfer so manageable it felt automatic. Nine months later the flights and stays were paid in full before departure.',
    hoursAgo: 120,
    replies: [
      {
        id: 'rep_201',
        author: 'daniel',
        content: 'Weekly micro-transfers make big ₹1L+ targets feel effortless.',
        hoursAgo: 36
      }
    ]
  },
  {
    id: 'post_3',
    author: 'amara',
    topic: 'Community',
    title: 'Why peer-backed micro-loans work better when built on trust',
    content: 'Backing someone’s equipment upgrade and watching every installment arrive early showed how transparent peer reputation outperforms impersonal credit models.',
    hoursAgo: 168,
    replies: [
      {
        id: 'rep_301',
        author: 'lena',
        content: 'Shared accountability changes repayment behavior completely.',
        hoursAgo: 48
      }
    ]
  },
  {
    id: 'post_4',
    author: 'priya',
    topic: 'Debt',
    title: 'Clearing a high-APR personal loan 14 months ahead of schedule',
    content: 'Every time a freelance bonus arrived, I routed 40% straight to principal prepayment instead of upgrading fixed lifestyle expenses.',
    hoursAgo: 216,
    replies: []
  }
];

export const DEMO_GROUPS: DemoGroup[] = [
  {
    id: 'grp_shopping',
    name: 'Smart Shopping & Deals',
    topic: 'Shopping',
    description: 'Compare credit card reward multipliers, track festive sale price history, and share honest reviews before big purchases.',
    creator: 'lena',
    hoursAgo: 336,
    threads: [
      {
        id: 'gth_shop_1',
        author: 'lena',
        title: 'Best voucher stacking tricks for electronics & groceries',
        content: 'Buying gift vouchers via reward portals before checkout consistently saves 4-6% on monthly Blinkit, Amazon, and BigBasket orders without waiting for seasonal sales.',
        hoursAgo: 48,
        replies: [
          {
            id: 'grep_101',
            author: 'daniel',
            content: 'Combining instant bank discounts with reward vouchers saved me ₹4,200 on an appliance last month.',
            hoursAgo: 24
          },
          {
            id: 'grep_102',
            author: 'priya',
            content: 'Always check price trackers too so discounted MRP isn’t inflated first.',
            hoursAgo: 10
          }
        ]
      },
      {
        id: 'gth_shop_2',
        author: 'theo',
        title: '24-hour cooling-off rule for impulse cart items',
        content: 'Leaving non-essential shopping items in the cart for 24 hours cut my monthly impulse orders by nearly half.',
        hoursAgo: 96,
        replies: []
      }
    ]
  },
  {
    id: 'grp_hoteling',
    name: 'Hoteling, Stays & Dining',
    topic: 'Hoteling',
    description: 'Discuss boutique hotels, loyalty point redemptions, weekend staycations, dining offers, and getting luxury experiences at fair prices.',
    creator: 'rohan',
    hoursAgo: 432,
    threads: [
      {
        id: 'gth_hotel_1',
        author: 'rohan',
        title: 'Goa & Coorg boutique stays under ₹6,500/night worth every rupee',
        content: 'Booking shoulder-season weekdays directly with heritage homestays instead of aggregators got us complimentary breakfast and room upgrades in Coorg.',
        hoursAgo: 36,
        replies: [
          {
            id: 'grep_201',
            author: 'amara',
            content: 'Direct booking also waives platform convenience fees and gives flexible check-out.',
            hoursAgo: 18
          }
        ]
      },
      {
        id: 'gth_hotel_2',
        author: 'amara',
        title: 'Hotel loyalty programs vs cashback cards — what actually pays better?',
        content: 'For 4-6 trips a year, transferring points to hotel partners gave 1.8x value compared to flat cashback on Bengaluru & Mumbai stays.',
        hoursAgo: 120,
        replies: []
      }
    ]
  },
  {
    id: 'grp_stocks',
    name: 'Stocks & Long-Term Investing',
    topic: 'Stocks',
    description: 'Exchange views on Indian equities, Nifty 50 index SIPs, quarterly earnings, ETFs, asset allocation, and dividend compounding.',
    creator: 'priya',
    hoursAgo: 504,
    threads: [
      {
        id: 'gth_stock_1',
        author: 'priya',
        title: 'Core-satellite portfolio split: 70% Index ETFs + 30% direct equities',
        content: 'Keeping 70% in low-cost Nifty 50 / Nifty Next 50 index funds removed daily chart stress while letting me research 6-8 high-conviction businesses in the remaining 30%.',
        hoursAgo: 24,
        replies: [
          {
            id: 'grep_301',
            author: 'rohan',
            content: 'Rebalancing once every 6 months keeps sector concentration in check too.',
            hoursAgo: 12
          },
          {
            id: 'grep_302',
            author: 'lena',
            content: 'Low expense ratios compound silently over 10+ years.',
            hoursAgo: 6
          }
        ]
      },
      {
        id: 'gth_stock_2',
        author: 'daniel',
        title: 'How do you handle market dips without pausing SIPs?',
        content: 'Automating SIP execution two days after salary credit helps treat red weeks as cheaper unit accumulation rather than panic.',
        hoursAgo: 72,
        replies: []
      }
    ]
  },
  {
    id: 'grp_travel',
    name: 'Travel & Forex Optimization',
    topic: 'Travel',
    description: 'Share zero-forex card setups, flight alert tools, rail passes, and real trip budgets across India, Japan, Southeast Asia, and Europe.',
    creator: 'theo',
    hoursAgo: 240,
    threads: [
      {
        id: 'gth_travel_1',
        author: 'theo',
        title: 'Zero-forex markup cards that actually work reliably in Tokyo & Kyoto',
        content: 'Loaded a Suica card directly in Apple Wallet and paired it with a zero-forex debit card for rural cash ATMs — saved roughly ₹6,000 in conversion spreads.',
        hoursAgo: 60,
        replies: []
      }
    ]
  },
  {
    id: 'grp_tech',
    name: 'Tech, Gadgets & Setups',
    topic: 'Tech',
    description: 'Compare laptops, creator gear, desk setups, SaaS subscriptions, and whether upgrades justify their ROI.',
    creator: 'daniel',
    hoursAgo: 288,
    threads: [
      {
        id: 'gth_tech_1',
        author: 'daniel',
        title: 'Refurbished workstation vs brand-new release — 18-month cost breakdown',
        content: 'Buying a 1-generation-old M-series laptop saved ₹48,000 upfront, which covered my dual-monitor desk setup with zero EMI.',
        hoursAgo: 96,
        replies: []
      }
    ]
  },
  {
    id: 'grp_housing',
    name: 'Renting, Homes & Real Estate',
    topic: 'Housing',
    description: 'Navigate security deposits, rent vs buy calculations, home loan prepayment schedules, and society maintenance planning.',
    creator: 'amara',
    hoursAgo: 384,
    threads: [
      {
        id: 'gth_house_1',
        author: 'amara',
        title: 'Paying just 1 extra EMI per year cuts a 20-year home loan by ~4 years',
        content: 'Ran an amortization check with our bank: one annual bonus prepayment directly against principal shaves lakhs in long-term interest.',
        hoursAgo: 72,
        replies: []
      }
    ]
  }
];

export const DEMO_LOANS = [
  {
    id: 'lend_1',
    borrower: 'daniel',
    amount: 18000,
    funded: 12500,
    reason: 'Tools for a new carpentry contract',
    story: 'A commercial fit-out contract came through and requires specialized power tools upfront. Repaying across 4 monthly installments once the first milestone invoice clears.',
    termMonths: 4,
    hoursAgo: 48
  },
  {
    id: 'lend_2',
    borrower: 'priya',
    amount: 12000,
    funded: 4500,
    reason: 'Nursing certification exam fee',
    story: 'One accredited exam stands between me and a senior ICU nursing grade that increases monthly take-home pay by 22%. Repaying in 3 months.',
    termMonths: 3,
    hoursAgo: 96
  },
  {
    id: 'lend_3',
    borrower: 'rohan',
    amount: 25000,
    funded: 15000,
    reason: 'Solar backup inverter for home studio',
    story: 'Eliminating grid downtime during client video editing sprints. Fixed monthly repayments auto-scheduled from recurring retainer payouts.',
    termMonths: 6,
    hoursAgo: 144
  }
];
