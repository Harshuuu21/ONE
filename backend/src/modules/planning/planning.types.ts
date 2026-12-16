export type Decision = 'YES' | 'CAUTION' | 'NO' | 'INSUFFICIENT_DATA';
export type Risk = 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN';

/** The contract every decision in ONE follows, so any answer can be explained and traced. */
export interface DecisionContext {
  decision: Decision;
  confidence: number; // 0-100
  risk: Risk;
  reasoning: string[];
  figures: Record<string, number | null>;
  policyVersion: string;
  dataSource: string;
}

export interface BudgetPlan {
  monthlyIncome: number;
  needs: BudgetLine;
  wants: BudgetLine;
  savings: BudgetLine;
  confidence: number;
  policyVersion: string;
  dataSource: string;
}

export interface BudgetLine {
  recommended: number;
  actual: number;
  difference: number; // actual minus recommended
}

export interface EmergencyFundPlan {
  targetMonths: number;
  targetAmount: number;
  current: number | null;
  shortfall: number | null;
  monthsCovered: number | null;
  suggestedMonthly: number;
  monthsToTarget: number | null;
  reasoning: string[];
  policyVersion: string;
}

export interface SafeToSpend {
  amount: number | null; // Null when there is not enough data
  reasoning: string[];
  confidence: number;
  policyVersion: string;
  dataSource: string;
}
