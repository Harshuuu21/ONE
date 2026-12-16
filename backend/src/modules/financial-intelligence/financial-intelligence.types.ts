export type DataSource = 'LIVE' | 'DEMO' | 'MIXED' | 'NONE';

/** The subset of a transaction the calculations need. */
export interface TxInput {
  id: string;
  title: string;
  merchant: string | null;
  amount: number;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  category: string;
  status: string;
  date: Date;
  isDemo: boolean;
}

export interface DebtInput {
  label: string;
  monthlyPayment: number;
  outstanding: number;
  nextPaymentDate: Date | null;
}

export interface CategoryTotal {
  category: string;
  amount: number;
  share: number;
  count: number;
}

export interface RecurringPayment {
  key: string;
  label: string;
  category: string;
  averageAmount: number;
  occurrences: number;
  lastDate: Date;
  nextExpectedDate: Date;
}

export interface HealthComponent {
  key: 'savingsRate' | 'emergencyFund' | 'debtToIncome' | 'incomeStability' | 'expenseStability';
  label: string;
  score: number | null;
  weight: number;
  detail: string;
}

export interface HealthScore {
  score: number | null;
  label: 'Strong' | 'Good' | 'Fair' | 'Needs attention' | 'Not enough data';
  components: HealthComponent[];
}

export interface Cashflow {
  income: number;
  expenses: number;
  net: number;
}

export interface FinancialPicture {
  asOf: Date;
  dataSource: DataSource;
  confidence: number;
  windowDays: number;
  transactionCount: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyEssentials: number;
  monthlyDebtPayments: number;
  monthlySurplus: number;
  savingsRate: number | null;
  debtToIncome: number | null;
  totalDebt: number;
  liquidBalance: number | null;
  earmarked: number;
  availableBalance: number | null;
  emergencyMonths: number | null;
  incomeVariation: number | null;
  expenseVariation: number | null;
  thisMonth: Cashflow;
  lastMonth: Cashflow;
  categories: CategoryTotal[];
  recurring: RecurringPayment[];
  upcomingDebts: DebtInput[];
  health: HealthScore;
  policyVersion: string;
}

export interface SignalDraft {
  type: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL' | 'POSITIVE';
  title: string;
  detail: string;
  evidence: Record<string, unknown>;
  dedupeKey: string;
}
