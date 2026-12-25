import { categoryLabel } from '../financial-intelligence/financial-intelligence.engine.js';
import { FinancialPicture, TxInput } from '../financial-intelligence/financial-intelligence.types.js';
import { formatMonth, startOfMonth } from '../../shared/utils/dates.js';
import { inr, round2 } from '../../shared/utils/money.js';

const MIN_BASELINE = 500;

const spentBetween = (transactions: TxInput[], from: Date, to: Date) =>
  transactions
    .filter((t) => t.type === 'EXPENSE' && t.status === 'COMPLETED' && t.date >= from && t.date < to)
    .reduce((total, t) => total + t.amount, 0);

/** Compares spending this month with the same number of days last month. */
export function spendingPace(transactions: TxInput[], now: Date) {
  const monthStart = startOfMonth(now);
  const previousStart = startOfMonth(now, -1);
  const elapsed = now.getTime() - monthStart.getTime();
  const previousEnd = new Date(Math.min(previousStart.getTime() + elapsed, monthStart.getTime()));
  const current = round2(spentBetween(transactions, monthStart, new Date(now.getTime() + 1)));
  const previous = round2(spentBetween(transactions, previousStart, previousEnd));
  const changePercent = previous >= MIN_BASELINE ? Math.round(((current - previous) / previous) * 100) : null;
  return { current, previous, changePercent };
}

export function headline(pace: ReturnType<typeof spendingPace>, picture: FinancialPicture): string {
  if (picture.dataSource === 'NONE') return 'Turn on automatic tracking or add a cash payment, and your first figures appear here.';
  const { changePercent } = pace;
  if (changePercent == null) return `You have spent ${inr(pace.current)} so far this month.`;
  if (Math.abs(changePercent) < 3) return 'Your spending matches this point last month.';
  // Large percentages only say that last month was quiet, so the amounts are clearer
  if (changePercent >= 100) {
    return `You have spent ${inr(pace.current)} this month. At this point last month it was ${inr(pace.previous)}.`;
  }
  return `You've spent ${Math.abs(changePercent)}% ${changePercent < 0 ? 'less' : 'more'} than at this point last month.`;
}

export function summary(picture: FinancialPicture, topGoal: { title: string; progress: number } | null): string {
  if (picture.dataSource === 'NONE') return 'Your spending, goals and suggestions will appear here.';
  const parts: string[] = [];
  const top = picture.categories[0];
  if (top) parts.push(`${categoryLabel(top.category)} is your largest cost at ${Math.round(top.share)}% of spending.`);
  if (picture.monthlyIncome > 0) {
    parts.push(
      picture.monthlySurplus >= 0
        ? `About ${inr(picture.monthlySurplus)} is left each month after spending and loans.`
        : `About ${inr(-picture.monthlySurplus)} more goes out than comes in each month.`
    );
  }
  if (topGoal) parts.push(`${topGoal.title} is ${topGoal.progress}% funded.`);
  return parts.join(' ');
}

export interface BalancePoint {
  label: string;
  value: number;
}

/**
 * Works backwards from today's balance: the balance at the end of a month is the next one
 * minus that month's net cashflow. Starts at the first month with any activity.
 */
export function balanceHistory(
  balanceNow: number,
  months: { from: Date; income: number; expenses: number; net: number }[]
): BalancePoint[] {
  const first = months.findIndex((m) => m.income > 0 || m.expenses > 0);
  if (first < 0) return [{ label: 'Now', value: round2(balanceNow) }];
  const active = months.slice(first);
  const points: BalancePoint[] = [];
  let balance = balanceNow;
  for (let i = active.length - 1; i >= 0; i--) {
    const label = i === active.length - 1 ? 'Now' : formatMonth(active[i].from);
    points.unshift({ label, value: round2(balance) });
    balance -= active[i].net;
  }
  // A balance below zero means some money came in unseen, so the line starts after that point
  const line = [{ label: 'Start', value: round2(balance) }, ...points];
  const lastBelowZero = line.slice(0, -1).map((p) => p.value < 0).lastIndexOf(true);
  return line.slice(lastBelowZero + 1);
}
