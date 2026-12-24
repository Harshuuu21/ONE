import { round2 } from '../../shared/utils/money.js';

export interface CashMove {
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  category: string;
  amount: number;
}

/** +1 when cash reaches the member's pocket, -1 when it leaves. */
const direction = ({ type, category }: CashMove): number => {
  if (type === 'INCOME' || category === 'CASH_WITHDRAWAL' || category === 'CASH_COUNTED_UP') return 1;
  return -1;
};

export function cashInHand(moves: CashMove[]): number {
  return round2(moves.reduce((total, move) => total + direction(move) * move.amount, 0));
}
