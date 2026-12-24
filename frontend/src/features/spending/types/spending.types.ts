export type SpendingCategory =
  | 'INVESTMENT'
  | 'MEDICINE'
  | 'FOOD'
  | 'GROCERIES'
  | 'PETROL'
  | 'SHOPPING'
  | 'SUBSCRIPTION'
  | 'TRANSPORT'
  | 'OUTING'
  | 'BILLS_UTILITIES'
  | 'EDUCATION'
  | 'RENT'
  | 'INSURANCE'
  | 'ENTERTAINMENT'
  | 'TRAVEL'
  | 'MISCELLANEOUS';

export type PeriodFilter =
  | 'THIS_WEEK'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'LAST_3_MONTHS'
  | 'THIS_YEAR'
  | 'CUSTOM';

export interface CategorySpendingItem {
  categoryId: SpendingCategory;
  displayName: string;
  icon: string;
  chartColor: string;
  grossSpend: number;
  refunds: number;
  netSpend: number;
  percentage: number;
  transactionCount: number;
}

export interface SpendingDistributionResponse {
  period: PeriodFilter;
  startDate: string;
  endDate: string;
  totalNetSpend: number;
  totalIncome: number;
  totalTransactions: number;
  categories: CategorySpendingItem[];
  isDemo?: boolean;
  dataSource?: 'DEMO_DATA' | 'REAL_TRANSACTION_DATA';
}

export interface CategoryCorrectionRequest {
  newCategory: SpendingCategory;
  rememberMerchantMapping?: boolean;
}

export interface CategoryCorrectionResponse {
  transactionId: string;
  previousCategory: string;
  originalPredictedCategory: string;
  finalCategory: SpendingCategory;
  isManuallyCorrected: boolean;
  correctionTimestamp: string;
  merchantMappingCreated: boolean;
  merchantIdentifier?: string;
  message: string;
}
