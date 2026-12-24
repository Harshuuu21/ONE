export type ActivityFilter = 'ALL' | 'EXPENSE' | 'INCOME' | 'CASH' | 'TRANSFER';

export type TransactionStatus = 'COMPLETED' | 'PENDING' | 'FAILED' | 'REVERSED' | 'REFUNDED';

export interface Transaction {
  id: string;
  title: string;
  merchant: string | null;
  amount: number;
  date: string;
  category: string;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  status: TransactionStatus;
  source: string;
  paymentMethod: string | null;
  /** Last digits of the account or card, as the bank wrote them. */
  accountHint: string | null;
  upiId: string | null;
  /** Set when the payment was in another currency. */
  originalAmount: number | null;
  originalCurrency: string | null;
  originalPredictedCategory: string | null;
  isManuallyCorrected: boolean;
  isDemo: boolean;
  note: string | null;
}
