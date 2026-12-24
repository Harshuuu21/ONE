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

interface DemoCircle {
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
    id: 'post_4',
    author: 'priya',
    topic: 'Debt',
    title: 'Clearing a high-APR personal loan 14 months ahead of schedule',
    content: 'Every time a freelance bonus arrived, I routed 40% straight to principal prepayment instead of upgrading fixed lifestyle expenses.',
    hoursAgo: 216,
    replies: []
  }
];

export const DEMO_CIRCLES: DemoCircle[] = [
  {
    id: 'circle_saving',
    name: 'Small savings, every day',
    topic: 'Everyday saving',
    description: 'Simple ways to spend a little less on groceries, bills and subscriptions without feeling it.',
    creator: 'lena',
    hoursAgo: 336,
    threads: [
      {
        id: 'thr_save_1',
        author: 'lena',
        title: 'What did you cancel this month?',
        content: 'I went through my auto-debits and found two apps I had not opened since summer. That is ₹448 a month back. What did you find?',
        hoursAgo: 20,
        replies: [
          {
            id: 'trp_101',
            author: 'daniel',
            content: 'A cloud storage plan I was paying for twice.',
            hoursAgo: 12,
          },
          {
            id: 'trp_102',
            author: 'priya',
            content: 'I set a reminder on the first Sunday of every month to check.',
            hoursAgo: 6,
          },
        ],
      },
      {
        id: 'thr_save_2',
        author: 'theo',
        title: 'The 24-hour rule for online carts',
        content: 'I leave anything that is not urgent in the cart for a day. About half of it never gets bought.',
        hoursAgo: 96,
        replies: [],
      },
    ],
  },
  {
    id: 'circle_salary',
    name: 'My first salary',
    topic: 'First salary',
    description: 'New to earning? Ask anything about payslips, PF, tax and what to do with the first few months of pay.',
    creator: 'rohan',
    hoursAgo: 432,
    threads: [
      {
        id: 'thr_sal_1',
        author: 'rohan',
        title: 'What I wish I knew about my first payslip',
        content: 'CTC and in-hand pay are very different numbers. Ask HR for the monthly in-hand figure before you plan your rent.',
        hoursAgo: 36,
        replies: [
          {
            id: 'trp_201',
            author: 'amara',
            content: 'Also check whether your bonus is counted inside the CTC.',
            hoursAgo: 18,
          },
        ],
      },
    ],
  },
  {
    id: 'circle_debt',
    name: 'Getting out of debt',
    topic: 'Clearing debt',
    description: 'Support and practical steps for clearing credit cards and personal loans. No judgement here.',
    creator: 'priya',
    hoursAgo: 504,
    threads: [
      {
        id: 'thr_debt_1',
        author: 'priya',
        title: 'Smallest balance first, or highest interest first?',
        content: 'Highest interest saves more money. Smallest balance keeps me going. I did one small loan first, then moved to the expensive card.',
        hoursAgo: 24,
        replies: [
          {
            id: 'trp_301',
            author: 'rohan',
            content: 'Same here. The first closed loan was the push I needed.',
            hoursAgo: 12,
          },
        ],
      },
    ],
  },
  {
    id: 'circle_travel',
    name: 'Travel on a budget',
    topic: 'Budget travel',
    description: 'Real trip costs, cheaper routes and stays that were worth it.',
    creator: 'theo',
    hoursAgo: 240,
    threads: [
      {
        id: 'thr_trav_1',
        author: 'theo',
        title: 'Five days in Coorg: what it really cost',
        content: 'Bus both ways, a homestay booked directly, and one hired scooter came to ₹11,400 for two. Food was the surprise at ₹3,900.',
        hoursAgo: 60,
        replies: [],
      },
    ],
  },
  {
    id: 'circle_home',
    name: 'Rent, deposits and first homes',
    topic: 'Home',
    description: 'Deposits, rent increases, home loans and moving costs.',
    creator: 'amara',
    hoursAgo: 384,
    threads: [
      {
        id: 'thr_home_1',
        author: 'amara',
        title: 'Getting a deposit back in full',
        content: 'Photos of every room on day one, shared with the owner by email, made our move-out argument very short.',
        hoursAgo: 72,
        replies: [],
      },
    ],
  },
  {
    id: 'circle_freelance',
    name: 'Freelancers and irregular income',
    topic: 'Freelancers',
    description: 'Late invoices, tax set-asides and living well when income changes every month.',
    creator: 'daniel',
    hoursAgo: 288,
    threads: [
      {
        id: 'thr_free_1',
        author: 'daniel',
        title: 'I pay myself a fixed salary now',
        content: 'Everything goes into one account and I move the same amount to my spending account on the 1st. Good months cover the slow ones.',
        hoursAgo: 96,
        replies: [],
      },
    ],
  },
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
