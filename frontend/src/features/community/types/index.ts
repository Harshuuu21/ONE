export type CommunityTab = 'circles' | 'feed' | 'leaderboard' | 'lending' | 'moderation';

export type CommunityTopic = 'All' | 'Mindset' | 'Goals' | 'Community' | 'Trips' | 'Debt';

export interface CommunityReply {
  id: string;
  authorId: string;
  author: string;
  reputationTitle: string;
  content: string;
  createdAt: string;
}

/** A post in the feed, or a discussion inside a circle. */
export interface CommunityPost {
  id: string;
  authorId: string;
  author: string;
  avatar?: string;
  reputationTitle: string;
  topic: Exclude<CommunityTopic, 'All'>;
  title: string;
  content: string;
  replies: number;
  helped: number;
  isHelpfulByMe?: boolean;
  isAuthor?: boolean;
  isDemo?: boolean;
  replyList: CommunityReply[];
  createdAt: string;
}

export type LendingStage =
  | 'REQUESTED'
  | 'ELIGIBILITY_CHECK'
  | 'RISK_EVALUATION'
  | 'MATCHING'
  | 'AGREEMENT_PENDING'
  | 'ACTIVE'
  | 'REPAYMENT'
  | 'COMPLETED'
  | 'DISPUTED'
  | 'DEFAULTED';

export interface LendingRequestItem {
  id: string;
  userId?: string;
  name: string;
  avatar?: string;
  reputation: number;
  reputationTitle: string;
  amount: number;
  funded: number;
  reason: string;
  story: string;
  termMonths: number;
  interestRate: number;
  backers: number;
  status: 'PENDING' | 'FUNDED';
  /** Where the loan is in its life. */
  stage: LendingStage;
  isDemo: boolean;
  /** Only the borrower and backers receive the fields below. */
  agreement?: { emi: number; totalRepayable: number; terms: string; acceptedAt: string | null } | null;
  nextInstallment?: { number: number; dueDate: string; amount: number } | null;
  isOwnRequest?: boolean;
  myContribution?: number;
  createdAt?: string;
}

export interface LendingSummary {
  trustCircle: number;
  activelyBacking: number;
  totalBacked: number;
  onTimeRate: number | null;
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  name: string;
  title: string;
  score: number;
  badges?: number;
  isCurrentUser?: boolean;
}

export interface LeaderboardData {
  entries: LeaderboardEntry[];
  myRank: number;
  myScore: number;
  myPercentile: number;
}

export interface CreatePostPayload {
  topic: Exclude<CommunityTopic, 'All'>;
  title: string;
  excerpt: string;
}

export interface CreateBorrowRequestPayload {
  reason: string;
  story?: string;
  amount: number;
  termMonths: number;
}

export const CIRCLE_TOPICS = [
  'Everyday saving',
  'First salary',
  'Clearing debt',
  'Home',
  'Budget travel',
  'Students',
  'Freelancers',
  'Family',
] as const;

export type CircleTopic = (typeof CIRCLE_TOPICS)[number];
export type CircleFilter = 'All' | 'Joined' | CircleTopic;

/** A place for people with the same interest to talk. No money is ever collected in one. */
export interface Circle {
  id: string;
  name: string;
  topic: CircleTopic;
  description: string;
  createdBy: string;
  isCreator: boolean;
  memberCount: number;
  isJoined: boolean;
  isDemo: boolean;
  threadsCount: number;
  threads: CommunityPost[];
  createdAt: string;
}

export interface CommunityOverview {
  posts: CommunityPost[];
  circles: Circle[];
  leaderboard: LeaderboardData;
  rulesAccepted: boolean;
  nickname: string | null;
  /** Null while lending is on hold. */
  lending: { requests: LendingRequestItem[]; summary: LendingSummary } | null;
}

export interface CreateCirclePayload {
  name: string;
  topic: CircleTopic;
  description: string;
}

export interface CreateThreadPayload {
  title: string;
  content: string;
}

export const REPORT_REASONS = {
  SCAM: 'Scam or asking for money',
  INVESTMENT_TIP: 'Share or investment tips',
  PRIVATE_INFO: 'Shows private information',
  HARASSMENT: 'Bullying or harassment',
  HATE: 'Hate speech',
  SEXUAL: 'Sexual content',
  SPAM: 'Spam',
  OTHER: 'Something else',
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;
export type ReportTargetType = 'POST' | 'REPLY' | 'CIRCLE' | 'MEMBER';

/** What a report or block is about. */
export interface SafetyTarget {
  type: ReportTargetType;
  id: string;
  /** The person who wrote it, when there is one to block. */
  author?: { id: string; name: string };
}

export interface BlockedMember {
  userId: string;
  name: string;
  blockedAt: string;
}

export interface ModerationItem {
  reportId: string;
  targetType: ReportTargetType;
  targetId: string;
  text: string;
  author: string | null;
  isHidden: boolean;
  count: number;
  reasons: ReportReason[];
  details: string[];
  firstReportedAt: string;
}
