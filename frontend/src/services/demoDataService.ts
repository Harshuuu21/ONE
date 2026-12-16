import { api } from '@/services/api';

export type UserPersona = 'STUDENT' | 'WORKING_PROFESSIONAL' | 'FREELANCER' | 'BUSINESS_OWNER';

export interface DemoDataStatusResponse {
  isInitialized: boolean;
  status: 'NOT_INITIALIZED' | 'INITIALIZING' | 'COMPLETED' | 'FAILED';
  persona?: UserPersona;
  generatedAt?: string;
  generatorVersion?: string;
  recordCounts?: {
    transactions: number;
    goals: number;
    loans: number;
    communities: number;
  };
}

export interface DemoTransaction {
  id: string;
  userId?: string;
  transactionRef: string;
  title: string;
  merchant: string;
  amount: number;
  category: string;
  type: 'INCOME' | 'EXPENSE';
  paymentMethod: 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'CASH';
  date: string | Date;
  status: 'COMPLETED' | 'PENDING' | 'FAILED';
  note?: string;
  isDemo: boolean;
}

export interface DemoGoal {
  id: string;
  userId?: string;
  title: string;
  description?: string;
  targetAmount: number;
  currentAmount: number;
  category: string;
  deadline?: string | Date;
  status: 'IN_PROGRESS' | 'COMPLETED';
  progressPercentage: number;
  isDemo: boolean;
}

export interface DemoLoan {
  id: string;
  type: 'PERSONAL' | 'EDUCATION' | 'VEHICLE' | 'BUSINESS' | 'HOME';
  lenderName: string;
  principal: number;
  interestRate: number;
  tenureMonths: number;
  monthlyEmi: number;
  startDate: string | Date;
  endDate: string | Date;
  outstandingBalance: number;
  nextPaymentDate?: string | Date | null;
  status: 'ACTIVE' | 'REPAID' | 'DEFAULTED';
  isDemo: boolean;
  repayments?: any[];
}

export interface DemoCommunity {
  id: string;
  name: string;
  description: string;
  category: string;
  adminName: string;
  memberCount: number;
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
  isDemo: boolean;
  contributions?: any[];
}

export interface DemoDataSummaryResponse {
  persona: UserPersona;
  status: 'COMPLETED';
  generatedAt: string;
  generatorVersion: string;
  financials: {
    initialBalance: number;
    closingBalance: number;
    totalIncome: number;
    totalExpenses: number;
    netSavings: number;
    savingsRatePercentage: number;
  };
  metrics: {
    transactionsCount: number;
    completedTransactionsCount: number;
    goalsCount: number;
    activeLoansCount: number;
    totalLoanDebt: number;
    monthlyEmiTotal: number;
    communitiesCount: number;
  };
  topCategories: Array<{
    category: string;
    totalSpent: number;
    percentage: number;
  }>;
  goals: DemoGoal[];
  loans: DemoLoan[];
  communities: DemoCommunity[];
  recentTransactions: DemoTransaction[];
}

export const DemoDataService = {
  getStatus: () => api.get<DemoDataStatusResponse>('/demo-data/status'),
  /** Null until the member creates demo data. */
  getSummary: () => api.get<DemoDataSummaryResponse | null>('/demo-data/summary'),
  initialize: (persona?: UserPersona, force?: boolean) =>
    api.post<DemoDataSummaryResponse>('/demo-data/initialize', { persona, force }),
  /** Replaces demo records only. Nothing the member added is touched. */
  reset: (persona?: UserPersona) =>
    api.post<DemoDataSummaryResponse>('/demo-data/reset', { persona, confirmReset: true }),
  remove: () => api.delete('/demo-data'),
};
