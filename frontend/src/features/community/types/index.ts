export type CommunityTab = 'feed' | 'lending' | 'circles' | 'leaderboard';

export type CommunityTopic = 'All' | 'Mindset' | 'Goals' | 'Community' | 'Trips' | 'Debt';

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
  interestRate?: number;
  backers: number;
  status?: string;
  isOwnRequest?: boolean;
  myContribution?: number;
  createdAt?: string;
}

export interface LendingSummary {
  trustCircle: number;
  activelyBacking: number;
  totalBacked: number;
  onTimeRate: number;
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
  lendingRequests: LendingRequestItem[];
  lendingSummary: LendingSummary;
  circles: SavingsCircle[];
  leaderboard: LeaderboardData;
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
  interestRate?: number;
}

export interface CreateCirclePayload {
  name: string;
  category: string;
  description: string;
  sharedGoal: string;
  targetAmount: number;
}
