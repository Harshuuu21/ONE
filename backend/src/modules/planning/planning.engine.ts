import { PolicyConfig } from '../policies/policy.registry.js';
import { FinancialPicture } from '../financial-intelligence/financial-intelligence.types.js';
import { startOfMonth } from '../../shared/utils/dates.js';
import { clamp, inr, round2 } from '../../shared/utils/money.js';
import { BudgetPlan, DecisionContext, Decision, EmergencyFundPlan, Risk, SafeToSpend } from './planning.types.js';

/** A share as readable text, so a small but real amount never reads as 0%. */
const percent = (share: number) => (share > 0 && share < 0.01 ? 'less than 1%' : `${Math.round(share * 100)}%`);

/** Pure affordability rules. They advise; nothing here moves money or approves a loan. */
type Policy = PolicyConfig<'planning'>;

interface Context {
  picture: FinancialPicture;
  policy: Policy;
  policyVersion: string;
}

const RISK_BY_DECISION: Record<Decision, Risk> = {
  YES: 'LOW',
  CAUTION: 'MEDIUM',
  NO: 'HIGH',
  INSUFFICIENT_DATA: 'UNKNOWN',
};

const decide = (
  { picture, policyVersion }: Context,
  decision: Decision,
  reasoning: string[],
  figures: DecisionContext['figures']
): DecisionContext => ({
  decision,
  confidence: picture.confidence,
  risk: RISK_BY_DECISION[decision],
  reasoning,
  figures,
  policyVersion,
  dataSource: picture.dataSource,
});

const needsMoreData = ({ picture, policy }: Context) =>
  picture.confidence < policy.minimumConfidence || picture.monthlyIncome <= 0;

const NOT_ENOUGH = 'ONE needs to see some income and spending first. This figure appears after a few weeks of tracking.';

export function recommendedBudget({ picture, policy, policyVersion }: Context): BudgetPlan {
  const income = picture.monthlyIncome;
  const needsActual = round2(picture.monthlyEssentials + picture.monthlyDebtPayments);
  const wantsActual = round2(Math.max(0, picture.monthlyExpenses - picture.monthlyEssentials));
  const line = (share: number, actual: number) => {
    const recommended = round2(income * share);
    return { recommended, actual, difference: round2(actual - recommended) };
  };
  return {
    monthlyIncome: income,
    needs: line(policy.budget.needs, needsActual),
    wants: line(policy.budget.wants, wantsActual),
    savings: line(policy.budget.savings, picture.monthlySurplus),
    confidence: picture.confidence,
    policyVersion,
    dataSource: picture.dataSource,
  };
}

export function emergencyFund({ picture, policy, policyVersion }: Context): EmergencyFundPlan {
  const variable = (picture.incomeVariation ?? 0) > policy.variableIncomeThreshold;
  const targetMonths = variable ? policy.emergencyMonths.variable : policy.emergencyMonths.stable;
  const monthlyFloor = picture.monthlyEssentials + picture.monthlyDebtPayments;
  const targetAmount = round2(monthlyFloor * targetMonths);
  const current = picture.availableBalance;
  const shortfall = current == null || monthlyFloor === 0 ? null : round2(Math.max(0, targetAmount - current));
  const suggestedMonthly = round2(Math.max(0, picture.monthlySurplus) * policy.goal.safeShareOfSurplus);
  return {
    targetMonths,
    targetAmount,
    current,
    shortfall,
    monthsCovered: picture.emergencyMonths,
    suggestedMonthly,
    monthsToTarget: shortfall != null && suggestedMonthly > 0 ? Math.ceil(shortfall / suggestedMonthly) : null,
    reasoning: monthlyFloor === 0 ? ['ONE has not seen essential costs such as rent, groceries or bills yet.'] : [
      `Essentials and loan payments come to ${inr(monthlyFloor)} a month.`,
      variable
        ? `Your income varies, so the target is ${targetMonths} months.`
        : `Your income is steady, so the target is ${targetMonths} months.`,
    ],
    policyVersion,
  };
}

/**
 * What can still be spent this month: income minus loan payments, goal savings, spending so far
 * and the essentials expected in the days left. Never more than the available balance.
 */
export function safeToSpend(ctx: Context, input: { goalsMonthly: number }): SafeToSpend {
  const { picture, policyVersion } = ctx;
  const { asOf } = picture;
  const monthStart = startOfMonth(asOf).getTime();
  const monthEnd = startOfMonth(asOf, 1).getTime();
  const shareLeft = (monthEnd - asOf.getTime()) / (monthEnd - monthStart);
  const essentialsLeft = round2(picture.monthlyEssentials * shareLeft);
  const base = { policyVersion, dataSource: picture.dataSource, confidence: picture.confidence };
  if (needsMoreData(ctx)) return { ...base, amount: null, reasoning: [NOT_ENOUGH] };

  const room =
    picture.monthlyIncome -
    picture.monthlyDebtPayments -
    input.goalsMonthly -
    picture.thisMonth.expenses -
    essentialsLeft;
  const amount = Math.max(0, Math.min(room, picture.availableBalance ?? room));
  return {
    ...base,
    amount: Math.floor(amount),
    reasoning: [
      `Income averages ${inr(picture.monthlyIncome)} a month.`,
      ...(picture.monthlyDebtPayments > 0 ? [`Loan payments take ${inr(picture.monthlyDebtPayments)}.`] : []),
      ...(input.goalsMonthly > 0 ? [`Your goals take ${inr(input.goalsMonthly)}.`] : []),
      `You have spent ${inr(picture.thisMonth.expenses)} this month${essentialsLeft > 0 ? `, and about ${inr(essentialsLeft)} of essentials is still to come` : ''}.`,
    ],
  };
}

/** Can the remaining cost be saved by the start date, and would it drain the safety buffer? */
export function canAffordTrip(
  ctx: Context,
  trip: { budget: number; saved: number; monthsUntil: number }
): DecisionContext {
  const { picture, policy } = ctx;
  const remaining = round2(Math.max(0, trip.budget - trip.saved));
  const months = Math.max(1, trip.monthsUntil);
  const requiredMonthly = round2(remaining / months);
  const figures = {
    budget: trip.budget,
    remaining,
    monthsUntil: months,
    requiredMonthly,
    monthlySurplus: picture.monthlySurplus,
    availableBalance: picture.availableBalance,
  };
  if (remaining === 0) return decide(ctx, 'YES', ['The trip is already fully funded.'], figures);
  if (needsMoreData(ctx)) return decide(ctx, 'INSUFFICIENT_DATA', [NOT_ENOUGH], figures);

  const reasoning = [`You need ${inr(requiredMonthly)} a month for ${months} month${months === 1 ? '' : 's'}.`];
  const buffer = round2((picture.monthlyEssentials + picture.monthlyDebtPayments) * policy.emergencyMonths.minimum);
  const spare = picture.availableBalance == null ? 0 : Math.max(0, picture.availableBalance - buffer);
  if (remaining <= spare * policy.trip.safeShareOfAvailable) {
    reasoning.push(`Your balance can cover it and still keep ${policy.emergencyMonths.minimum} months of essentials.`);
    return decide(ctx, 'YES', reasoning, figures);
  }
  if (picture.monthlySurplus <= 0) {
    reasoning.push('Nothing is left over after your usual spending, so there is no room to save for it.');
    return decide(ctx, 'NO', reasoning, figures);
  }
  const share = requiredMonthly / picture.monthlySurplus;
  reasoning.push(`That is ${percent(share)} of the ${inr(picture.monthlySurplus)} you have left each month.`);
  if (share <= policy.trip.safeShareOfSurplus) return decide(ctx, 'YES', reasoning, figures);
  if (share <= policy.trip.maxShareOfSurplus) {
    reasoning.push('It is possible, but little would be left for other goals.');
    return decide(ctx, 'CAUTION', reasoning, figures);
  }
  const affordableMonths = Math.ceil(remaining / (picture.monthlySurplus * policy.trip.safeShareOfSurplus));
  reasoning.push(`Allowing about ${affordableMonths} months, or lowering the budget, would make it comfortable.`);
  return decide(ctx, 'NO', reasoning, figures);
}

export function canCreateGoal(
  ctx: Context,
  goal: { target: number; saved: number; months: number; otherGoalsMonthly: number }
): DecisionContext {
  const { picture, policy } = ctx;
  const remaining = round2(Math.max(0, goal.target - goal.saved));
  const months = Math.max(1, goal.months);
  const requiredMonthly = round2(remaining / months);
  const free = round2(picture.monthlySurplus - goal.otherGoalsMonthly);
  const figures = {
    remaining,
    months,
    requiredMonthly,
    monthlySurplus: picture.monthlySurplus,
    otherGoalsMonthly: goal.otherGoalsMonthly,
    freeEachMonth: free,
  };
  if (remaining === 0) return decide(ctx, 'YES', ['This goal is already reached.'], figures);
  if (needsMoreData(ctx)) return decide(ctx, 'INSUFFICIENT_DATA', [NOT_ENOUGH], figures);

  const reasoning = [`Reaching it in ${months} month${months === 1 ? '' : 's'} takes ${inr(requiredMonthly)} a month.`];
  if (free <= 0) {
    reasoning.push('Your current goals and spending already use everything you have left each month.');
    return decide(ctx, 'NO', reasoning, figures);
  }
  const share = requiredMonthly / free;
  reasoning.push(`That is ${percent(share)} of the ${inr(free)} you have free after other goals.`);
  if (share <= policy.goal.safeShareOfSurplus) return decide(ctx, 'YES', reasoning, figures);
  if (share <= policy.goal.maxShareOfSurplus) return decide(ctx, 'CAUTION', reasoning, figures);
  reasoning.push(`A date about ${Math.ceil(remaining / (free * policy.goal.safeShareOfSurplus))} months away would fit.`);
  return decide(ctx, 'NO', reasoning, figures);
}

/** Can this person set the money aside and afford to lose it? */
export function canLendMoney(ctx: Context, loan: { amount: number }): DecisionContext {
  const { picture, policy } = ctx;
  const available = picture.availableBalance;
  const monthlyFloor = picture.monthlyEssentials + picture.monthlyDebtPayments;
  const monthsAfter =
    available == null || monthlyFloor <= 0 ? null : round2(Math.max(0, available - loan.amount) / monthlyFloor);
  const figures = { amount: loan.amount, availableBalance: available, emergencyMonthsAfter: monthsAfter };
  if (available == null || needsMoreData(ctx)) return decide(ctx, 'INSUFFICIENT_DATA', [NOT_ENOUGH], figures);

  const share = available > 0 ? loan.amount / available : 1;
  const reasoning = [
    `${inr(loan.amount)} is ${percent(clamp(share, 0, 1))} of the ${inr(available)} you have available.`,
  ];
  if (monthsAfter != null) reasoning.push(`You would still have ${monthsAfter.toFixed(1)} months of essentials covered.`);
  if (share > policy.lend.maxShareOfAvailable || (monthsAfter != null && monthsAfter < policy.lend.minEmergencyMonths)) {
    reasoning.push('That is more than is safe to lend, because a loan may not be repaid.');
    return decide(ctx, 'NO', reasoning, figures);
  }
  return decide(ctx, share <= policy.lend.safeShareOfAvailable ? 'YES' : 'CAUTION', reasoning, figures);
}
