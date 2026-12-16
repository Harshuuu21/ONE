export type CommunityTab = 'feed' | 'groups' | 'lending' | 'circles' | 'leaderboard';

export type CommunityTopic = 'All' | 'Mindset' | 'Goals' | 'Community' | 'Trips' | 'Debt';

export type GroupTopic =
  | 'Shopping'
  | 'Hoteling'
  | 'Stocks'
  | 'Travel'
  | 'Tech'
  | 'Housing'
  | 'Lifestyle';

export type GroupFilterTopic = 'All' | 'Joined' | GroupTopic;

export interface GroupThread {
  id: string;
  authorId: string;
  author: string;
  avatar?: string;
  reputationTitle: string;
  title: string;
  content: string;
  helped: number;
  isHelpfulByMe?: boolean;
  isAuthor?: boolean;
  replies: number;
  replyList: CommunityReply[];
  createdAt: string;
}

export interface InterestGroup {
  id: string;
  name: string;
  topic: GroupTopic;
  description: string;
  createdBy: string;
  memberCount: number;
  isJoined: boolean;
  threadsCount?: number;
  threads: GroupThread[];
  createdAt: string;
}

export interface CommunityReply {
  id: string;
  authorId: string;
  author: string;
  reputationTitle: string;
  content: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  author: string;
  avatar?: string;
  reputationTitle: string;
  topic: Exclude<CommunityTopic, 'All'>;
  title: string;
  excerpt: string;
  replies: number;
  helped: number;
  isHelpfulByMe?: boolean;
  isAuthor?: boolean;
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

export interface CircleMember {
  id: string;
  name: string;
  avatar?: string;
  role: string;
  totalContributed: number;
}

export interface CircleContribution {
  id: string;
  contributorName: string;
  isUserContribution: boolean;
  amount: number;
  date: string;
  note?: string;
}

export interface SavingsCircle {
  id: string;
  name: string;
  description: string;
  category: string;
  adminName: string;
  memberCount: number;
  isJoined: boolean;
  membersSnapshot: CircleMember[];
  sharedGoal: string;
  targetAmount: number;
  totalContributions: number;
  progress: number;
  contributions: CircleContribution[];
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

export interface CommunityOverview {
  posts: CommunityPost[];
  groups: InterestGroup[];
  lendingRequests: LendingRequestItem[];
  lendingSummary: LendingSummary;
  circles: SavingsCircle[];
  leaderboard: LeaderboardData;
}

export interface CreateGroupPayload {
  name: string;
  topic: GroupTopic;
  description: string;
}

export interface CreateGroupThreadPayload {
  title: string;
  content: string;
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

export interface CreateCirclePayload {
  name: string;
  category: string;
  description: string;
  sharedGoal: string;
  targetAmount: number;
}
