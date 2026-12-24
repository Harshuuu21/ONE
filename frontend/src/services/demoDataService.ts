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
  };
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
  };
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
