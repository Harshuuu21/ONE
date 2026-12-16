export type TransactionFilter = 'all' | 'expense' | 'income';

export interface Transaction {
  id: string;
  merchant: string;
  amount: number;
  date: string;
  category: string;
  type: 'income' | 'expense' | 'transfer';
  paymentMethod?: string;
  upiId?: string;
  originalPredictedCategory?: string;
  isManuallyCorrected: boolean;
  isDemo: boolean;
  note?: string;
}
