import { PolicyConfig } from '../policies/policy.registry.js';
import { clamp, inr, round2, sum } from '../../shared/utils/money.js';
import { DAY_MS, formatDay, monthKey, startOfDay, startOfMonth } from '../../shared/utils/dates.js';
import {
  Cashflow,
  CategoryTotal,
  DataSource,
  DebtInput,
  FinancialPicture,
  HealthComponent,
  HealthScore,
  RecurringPayment,
  SignalDraft,
  TxInput,
} from './financial-intelligence.types.js';

/**
 * Pure calculations: no database, no clock, no randomness. The same inputs always give the
 * same figures. Formulas are documented in docs/ALGORITHMS.md.
 */
type Policy = PolicyConfig<'intelligence'>;

const DAYS_PER_MONTH = 30;
const MIN_HEALTH_WEIGHT = 0.4;
const UNSETTLED = new Set(['REFUNDED', 'REVERSED', 'FAILED', 'PENDING']);

/** Only settled income and expenses count. Transfers between the user's own pots never do. */
const settled = (txs: TxInput[]) => txs.filter((t) => !UNSETTLED.has(t.status) && t.type !== 'TRANSFER');

const total = (txs: TxInput[], type: TxInput['type']) =>
  sum(txs.filter((t) => t.type === type).map((t) => t.amount));

export function cashflow(txs: TxInput[], from: Date, to: Date): Cashflow {
  const inRange = settled(txs).filter((t) => t.date >= from && t.date < to);
  const income = total(inRange, 'INCOME');
  const expenses = total(inRange, 'EXPENSE');
  return { income, expenses, net: round2(income - expenses) };
}

export function categoryTotals(txs: TxInput[]): CategoryTotal[] {
  const byCategory = new Map<string, { amount: number; count: number }>();
  for (const t of settled(txs)) {
    if (t.type !== 'EXPENSE') continue;
    const entry = byCategory.get(t.category) ?? { amount: 0, count: 0 };
    entry.amount += t.amount;
    entry.count++;
    byCategory.set(t.category, entry);
  }
  const all = [...byCategory.values()].reduce((a, b) => a + b.amount, 0);
  return [...byCategory]
    .map(([category, { amount, count }]) => ({
      category,
      amount: round2(amount),
      share: all > 0 ? round2((amount / all) * 100) : 0,
      count,
    }))
    .sort((a, b) => b.amount - a.amount);
}

/** Coefficient of variation (standard deviation / mean). Null with fewer than two periods. */
export function variation(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean <= 0) return null;
  const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
  return round2(Math.sqrt(variance) / mean);
}

/** Totals per complete rolling 30-day block, newest first. */
function rollingTotals(txs: TxInput[], type: TxInput['type'], now: Date, historyDays: number): number[] {
  return Array.from({ length: Math.floor(historyDays / DAYS_PER_MONTH) }, (_, i) => {
    const to = now.getTime() - i * 30 * DAY_MS;
    const block = txs.filter((t) => t.date.getTime() <= to && t.date.getTime() > to - 30 * DAY_MS);
    return total(block, type);
  });
}

export function detectRecurring(txs: TxInput[], now: Date, policy: Policy['recurring']): RecurringPayment[] {
  const groups = new Map<string, TxInput[]>();
  for (const t of settled(txs)) {
    if (t.type !== 'EXPENSE') continue;
    const key = (t.merchant || t.title).trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  const found: RecurringPayment[] = [];
  for (const [key, items] of groups) {
    if (items.length < policy.minOccurrences) continue;
    const sorted = [...items].sort((a, b) => a.date.getTime() - b.date.getTime());
    const average = sum(sorted.map((t) => t.amount)) / sorted.length;
    const steadyAmount = sorted.every((t) => Math.abs(t.amount - average) <= average * policy.amountTolerance);
    const gaps = sorted.slice(1).map((t, i) => (t.date.getTime() - sorted[i].date.getTime()) / DAY_MS);
    const steadyGap = gaps.every((g) => g >= policy.minGapDays && g <= policy.maxGapDays);
    if (!steadyAmount || !steadyGap) continue;

    const last = sorted[sorted.length - 1];
    const averageGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const next = new Date(last.date.getTime() + averageGap * DAY_MS);
    if (next.getTime() < now.getTime() - 10 * DAY_MS) continue; // The payment has stopped
    found.push({
      key,
      label: last.merchant || last.title,
      category: last.category,
      averageAmount: round2(average),
      occurrences: sorted.length,
      lastDate: last.date,
      nextExpectedDate: next,
    });
  }
  return found.sort((a, b) => a.nextExpectedDate.getTime() - b.nextExpectedDate.getTime());
}

type HealthInput = Pick<
  FinancialPicture,
  'savingsRate' | 'emergencyMonths' | 'debtToIncome' | 'incomeVariation' | 'expenseVariation'
>;

export function healthScore(input: HealthInput, policy: Policy['health']): HealthScore {
  const { weights } = policy;
  /** 0 at `worst`, 100 at `best`, linear in between. */
  const scale = (value: number | null, worst: number, best: number) =>
    value == null ? null : Math.round(clamp((value - worst) / (best - worst), 0, 1) * 100);
  const percent = (value: number) => `${Math.round(value * 100)}%`;

  const components: HealthComponent[] = [
    {
      key: 'savingsRate',
      label: 'Savings rate',
      weight: weights.savingsRate,
      score: scale(input.savingsRate, 0, policy.targetSavingsRate),
      detail:
        input.savingsRate == null
          ? 'No income recorded yet'
          : `${percent(input.savingsRate)} of income kept; target ${percent(policy.targetSavingsRate)}`,
    },
    {
      key: 'emergencyFund',
      label: 'Emergency fund',
      weight: weights.emergencyFund,
      score: scale(input.emergencyMonths, 0, policy.targetEmergencyMonths),
      detail:
        input.emergencyMonths == null
          ? 'Needs your balance and your essential costs'
          : `${input.emergencyMonths > 24 ? 'More than 24' : input.emergencyMonths.toFixed(1)} months of essentials; target ${policy.targetEmergencyMonths}`,
    },
    {
      key: 'debtToIncome',
      label: 'Debt load',
      weight: weights.debtToIncome,
      score: scale(input.debtToIncome, policy.maxDebtToIncome, 0),
      detail:
        input.debtToIncome == null
          ? 'No income recorded yet'
          : `${percent(input.debtToIncome)} of income goes to loan payments`,
    },
    {
      key: 'incomeStability',
      label: 'Income stability',
      weight: weights.incomeStability,
      score: scale(input.incomeVariation, policy.maxIncomeVariation, 0),
      detail:
        input.incomeVariation == null
          ? 'Needs two months of data'
          : `Monthly income varies by ${percent(input.incomeVariation)}`,
    },
    {
      key: 'expenseStability',
      label: 'Spending stability',
      weight: weights.expenseStability,
      score: scale(input.expenseVariation, policy.maxExpenseVariation, 0),
      detail:
        input.expenseVariation == null
          ? 'Needs two months of data'
          : `Monthly spending varies by ${percent(input.expenseVariation)}`,
    },
  ];

  // Missing components are left out and the rest re-weighted, rather than guessed.
  const known = components.filter((c) => c.score != null);
  const weight = known.reduce((a, c) => a + c.weight, 0);
  if (weight < MIN_HEALTH_WEIGHT) return { score: null, label: 'Not enough data', components };
  const score = Math.round(known.reduce((a, c) => a + c.score! * c.weight, 0) / weight);
  return {
    score,
    label: score >= 75 ? 'Strong' : score >= 55 ? 'Good' : score >= 35 ? 'Fair' : 'Needs attention',
    components,
  };
}

export interface PictureInput {
  now: Date;
  transactions: TxInput[];
  liquidBalance: number | null;
  earmarked: number;
  debts: DebtInput[];
  policy: Policy;
  policyVersion: string;
}

export function buildPicture(input: PictureInput): FinancialPicture {
  const { now, policy, debts, liquidBalance, earmarked } = input;
  const all = settled(input.transactions).filter((t) => t.date <= now);
  const windowStart = startOfDay(new Date(now.getTime() - policy.lookbackDays * DAY_MS));
  const recent = all.filter((t) => t.date >= windowStart);

  // Older history means the whole window was observed, even if its first days had no transactions.
  const firstDate = all.reduce((min, t) => Math.min(min, t.date.getTime()), now.getTime());
  const historyDays = Math.ceil((now.getTime() - Math.max(firstDate, windowStart.getTime())) / DAY_MS);
  // Only whole months are averaged: 35 days can hold two salaries, but that is not two salaries a month.
  const months = Math.max(1, Math.floor(historyDays / DAYS_PER_MONTH));
  const averagedFrom = now.getTime() - months * DAYS_PER_MONTH * DAY_MS;
  const averaged = recent.filter((t) => t.date.getTime() > averagedFrom);
  const perMonth = (amount: number) => round2(amount / months);

  const monthlyIncome = perMonth(total(averaged, 'INCOME'));
  const monthlyExpenses = perMonth(total(averaged, 'EXPENSE'));
  const essentials = new Set(policy.essentialCategories);
  const monthlyEssentials = perMonth(total(averaged.filter((t) => essentials.has(t.category)), 'EXPENSE'));
  const monthlyDebtPayments = sum(debts.map((d) => d.monthlyPayment));
  const monthlySurplus = round2(monthlyIncome - monthlyExpenses - monthlyDebtPayments);
  const hasIncome = monthlyIncome > 0;

  const availableBalance = liquidBalance == null ? null : round2(Math.max(0, liquidBalance - earmarked));
  const monthlyFloor = monthlyEssentials + monthlyDebtPayments;

  const demoCount = all.filter((t) => t.isDemo).length;
  const dataSource: DataSource =
    all.length === 0 ? 'NONE' : demoCount === 0 ? 'LIVE' : demoCount === all.length ? 'DEMO' : 'MIXED';

  const confidence = Math.round(
    60 * clamp(historyDays / policy.fullConfidenceDays, 0, 1) +
      25 * clamp(recent.length / policy.fullConfidenceTransactions, 0, 1) +
      (liquidBalance == null ? 0 : 15)
  );

  const ratios: HealthInput = {
    savingsRate: hasIncome ? round2(monthlySurplus / monthlyIncome) : null,
    debtToIncome: hasIncome ? round2(monthlyDebtPayments / monthlyIncome) : null,
    emergencyMonths: availableBalance != null && monthlyFloor > 0 ? round2(availableBalance / monthlyFloor) : null,
    incomeVariation: variation(rollingTotals(recent, 'INCOME', now, historyDays)),
    expenseVariation: variation(rollingTotals(recent, 'EXPENSE', now, historyDays)),
  };

  const monthStart = startOfMonth(now);
  return {
    asOf: now,
    dataSource,
    confidence,
    windowDays: historyDays,
    transactionCount: recent.length,
    monthlyIncome,
    monthlyExpenses,
    monthlyEssentials,
    monthlyDebtPayments,
    monthlySurplus,
    ...ratios,
    totalDebt: sum(debts.map((d) => d.outstanding)),
    liquidBalance,
    earmarked,
    availableBalance,
    thisMonth: cashflow(all, monthStart, new Date(now.getTime() + 1)),
    lastMonth: cashflow(all, startOfMonth(now, -1), monthStart),
    categories: categoryTotals(recent),
    recurring: detectRecurring(all, now, policy.recurring),
    upcomingDebts: debts.filter((d) => d.nextPaymentDate),
    health: healthScore(ratios, policy.health),
    policyVersion: input.policyVersion,
  };
}

/** "BILLS_UTILITIES" becomes "Bills & utilities". */
export function categoryLabel(category: string): string {
  const text = category.replace(/_/g, ' & ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function detectSignals(picture: FinancialPicture, transactions: TxInput[], policy: Policy): SignalDraft[] {
  const { signals } = policy;
  const now = picture.asOf;
  const month = monthKey(now);
  const drafts: SignalDraft[] = [];

  // Compares the last 30 days in each category with the average of the 60 days before.
  if (picture.windowDays >= 60) {
    const cut = now.getTime() - 30 * DAY_MS;
    const earlierDays = Math.min(60, picture.windowDays - 30);
    const earlierStart = cut - earlierDays * DAY_MS;
    const recent = categoryTotals(transactions.filter((t) => t.date.getTime() > cut && t.date <= now));
    const usualByCategory = new Map(
      categoryTotals(
        transactions.filter((t) => t.date.getTime() <= cut && t.date.getTime() > earlierStart)
      ).map((c) => [c.category, (c.amount * 30) / earlierDays])
    );
    for (const c of recent) {
      const usual = usualByCategory.get(c.category);
      if (!usual) continue;
      const extra = round2(c.amount - usual);
      if (c.amount < usual * signals.spikeRatio || extra < signals.spikeMinAmount) continue;
      drafts.push({
        type: 'SPENDING_SPIKE',
        severity: 'WARNING',
        title: `${categoryLabel(c.category)} spending is up`,
        detail: `${inr(c.amount)} in the last 30 days, ${inr(extra)} more than your usual ${inr(usual)}.`,
        evidence: { category: c.category, last30Days: c.amount, usual: round2(usual), extra },
        dedupeKey: `SPENDING_SPIKE:${c.category}:${month}`,
      });
    }
  }

  if (picture.monthlyIncome > 0 && picture.monthlySurplus < 0) {
    drafts.push({
      type: 'NEGATIVE_CASHFLOW',
      severity: 'CRITICAL',
      title: 'You are spending more than you earn',
      detail: `On average ${inr(-picture.monthlySurplus)} more goes out than comes in each month.`,
      evidence: {
        monthlyIncome: picture.monthlyIncome,
        monthlyExpenses: picture.monthlyExpenses,
        monthlyDebtPayments: picture.monthlyDebtPayments,
      },
      dedupeKey: `NEGATIVE_CASHFLOW:${month}`,
    });
  }

  if (picture.emergencyMonths != null && picture.emergencyMonths < signals.lowBufferMonths) {
    drafts.push({
      type: 'LOW_BUFFER',
      severity: 'WARNING',
      title: 'Your safety buffer is thin',
      detail: `Available money covers ${picture.emergencyMonths.toFixed(1)} months of essentials.`,
      evidence: { emergencyMonths: picture.emergencyMonths, availableBalance: picture.availableBalance },
      dedupeKey: `LOW_BUFFER:${month}`,
    });
  }

  if (picture.debtToIncome != null && picture.debtToIncome > signals.highDebtToIncome) {
    drafts.push({
      type: 'HIGH_DEBT_LOAD',
      severity: 'WARNING',
      title: 'Loan payments take a large share of income',
      detail: `${Math.round(picture.debtToIncome * 100)}% of income goes to loan payments.`,
      evidence: { debtToIncome: picture.debtToIncome, monthlyDebtPayments: picture.monthlyDebtPayments },
      dedupeKey: `HIGH_DEBT_LOAD:${month}`,
    });
  }

  if (picture.savingsRate != null && picture.savingsRate >= signals.strongSavingsRate) {
    drafts.push({
      type: 'STRONG_SAVINGS',
      severity: 'POSITIVE',
      title: 'You are saving well',
      detail: `You keep about ${Math.round(picture.savingsRate * 100)}% of what you earn.`,
      evidence: { savingsRate: picture.savingsRate, monthlySurplus: picture.monthlySurplus },
      dedupeKey: `STRONG_SAVINGS:${month}`,
    });
  }

  if (picture.monthlyIncome > 0) {
    const weekAgo = now.getTime() - 7 * DAY_MS;
    const threshold = picture.monthlyIncome * signals.largeTransactionShareOfIncome;
    for (const t of settled(transactions)) {
      if (t.type !== 'EXPENSE' || t.category === 'RENT' || t.amount < threshold) continue;
      if (t.date.getTime() < weekAgo || t.date > now) continue;
      const incomeShare = Math.round((t.amount / picture.monthlyIncome) * 100);
      drafts.push({
        type: 'LARGE_TRANSACTION',
        severity: 'INFO',
        title: `Large payment: ${t.merchant || t.title}`,
        detail: `${inr(t.amount)} on ${formatDay(t.date)} is ${incomeShare}% of a month's income.`,
        evidence: { transactionId: t.id, amount: t.amount },
        dedupeKey: `LARGE_TRANSACTION:${t.id}`,
      });
    }
  }

  return drafts;
}
