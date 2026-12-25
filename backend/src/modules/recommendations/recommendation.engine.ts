import { FinancialPicture } from '../financial-intelligence/financial-intelligence.types.js';
import { categoryLabel } from '../financial-intelligence/financial-intelligence.engine.js';
import { BudgetPlan, EmergencyFundPlan } from '../planning/planning.types.js';
import { inr, round2 } from '../../shared/utils/money.js';

export interface RecommendationDraft {
  type: string;
  title: string;
  body: string;
  priority: number;
  confidence: number;
  impactAmount: number | null;
  actionLabel: string;
  actionHref: string;
  reasoning: string[];
  dedupeKey: string;
}

export interface GoalPace {
  id: string;
  title: string;
  remaining: number;
  monthsLeft: number;
  monthlyTarget: number;
}

interface Input {
  picture: FinancialPicture;
  budget: BudgetPlan;
  emergency: EmergencyFundPlan;
  goals: GoalPace[];
  spikes: { category: string; extra: number }[];
  /** The way ONE could learn about this member's money, when it has none yet. */
  missingSource: 'TRACKING' | 'BANK' | null;
}

const MINIMUM_CONFIDENCE = 30;

/** Turns calculated figures into at most one suggestion per topic, ranked by urgency. */
export function recommend(input: Input): RecommendationDraft[] {
  const { picture, budget, emergency, goals, spikes } = input;
  const drafts: RecommendationDraft[] = [];
  const add = (draft: Omit<RecommendationDraft, 'confidence'>) =>
    drafts.push({ ...draft, confidence: picture.confidence });

  if (input.missingSource === 'TRACKING') {
    add({
      type: 'TURN_ON_TRACKING',
      title: 'Turn on automatic tracking',
      body: 'ONE needs your income and spending to give advice that fits you.',
      priority: picture.dataSource === 'NONE' ? 95 : 40,
      impactAmount: null,
      actionLabel: 'Turn on',
      actionHref: '/tracking',
      reasoning: ['No phone is sending payments to ONE.'],
      dedupeKey: 'TURN_ON_TRACKING',
    });
  }
  if (input.missingSource === 'BANK') {
    add({
      type: 'LINK_ACCOUNT',
      title: 'Link a bank account',
      body: 'ONE needs your income and spending to give advice that fits you.',
      priority: picture.dataSource === 'NONE' ? 95 : 40,
      impactAmount: null,
      actionLabel: 'Link account',
      actionHref: '/wallet',
      reasoning: ['No bank account is linked.'],
      dedupeKey: 'LINK_ACCOUNT',
    });
  }
  if (picture.confidence < MINIMUM_CONFIDENCE || picture.monthlyIncome <= 0) return drafts;

  if (picture.monthlySurplus < 0) {
    const gap = -picture.monthlySurplus;
    const largest = picture.categories.find((c) => c.category !== 'RENT');
    add({
      type: 'CLOSE_GAP',
      title: `Close a ${inr(gap)} monthly gap`,
      body: largest
        ? `Start with ${categoryLabel(largest.category).toLowerCase()}, your largest flexible cost.`
        : 'More goes out than comes in each month.',
      priority: 100,
      impactAmount: gap,
      actionLabel: 'See spending',
      actionHref: '/activity',
      reasoning: [
        `Income averages ${inr(picture.monthlyIncome)} a month.`,
        `Spending and loan payments average ${inr(picture.monthlyExpenses + picture.monthlyDebtPayments)}.`,
      ],
      dedupeKey: 'CLOSE_GAP',
    });
  }

  if (emergency.shortfall && emergency.shortfall > 0 && emergency.suggestedMonthly >= 100) {
    add({
      type: 'BUILD_EMERGENCY_FUND',
      title: 'Build your emergency fund',
      body: `Setting aside ${inr(emergency.suggestedMonthly)} a month reaches ${emergency.targetMonths} months of essentials in about ${emergency.monthsToTarget} months.`,
      priority: (emergency.monthsCovered ?? 0) < 3 ? 85 : 55,
      impactAmount: emergency.suggestedMonthly,
      actionLabel: 'Create goal',
      actionHref: '/goals',
      reasoning: [...emergency.reasoning, `You have ${inr(emergency.current ?? 0)} available now.`],
      dedupeKey: 'BUILD_EMERGENCY_FUND',
    });
  }

  for (const spike of [...spikes].sort((a, b) => b.extra - a.extra).slice(0, 2)) {
    add({
      type: 'REDUCE_CATEGORY',
      title: `Bring ${categoryLabel(spike.category).toLowerCase()} back to normal`,
      body: `Returning to your usual level would free up about ${inr(spike.extra)} a month.`,
      priority: 70,
      impactAmount: spike.extra,
      actionLabel: 'See spending',
      actionHref: '/activity',
      reasoning: [`The last 30 days were ${inr(spike.extra)} above your average.`],
      dedupeKey: `REDUCE_CATEGORY:${spike.category}`,
    });
  }

  for (const goal of goals) {
    const needed = round2(goal.remaining / Math.max(1, goal.monthsLeft));
    if (goal.remaining <= 0 || goal.monthlyTarget <= 0 || needed <= goal.monthlyTarget * 1.1) continue;
    add({
      type: 'GOAL_BEHIND',
      title: `${goal.title} is behind schedule`,
      body: `It needs ${inr(needed)} a month to finish on time; the plan is ${inr(goal.monthlyTarget)}.`,
      priority: 65,
      impactAmount: round2(needed - goal.monthlyTarget),
      actionLabel: 'Review goal',
      actionHref: '/goals',
      reasoning: [`${inr(goal.remaining)} is left with ${goal.monthsLeft} months to go.`],
      dedupeKey: `GOAL_BEHIND:${goal.id}`,
    });
  }

  const planned = round2(goals.reduce((total, g) => total + g.monthlyTarget, 0));
  const unassigned = round2(picture.monthlySurplus - planned);
  if (unassigned >= picture.monthlyIncome * 0.05) {
    add({
      type: 'ASSIGN_SURPLUS',
      title: `Put ${inr(unassigned)} a month to work`,
      body: 'This much is left each month after spending, loans and the goals you have planned.',
      priority: 50,
      impactAmount: unassigned,
      actionLabel: 'Plan a goal',
      actionHref: '/goals',
      reasoning: [
        `Monthly surplus is ${inr(picture.monthlySurplus)}.`,
        `Your goals use ${inr(planned)} of it.`,
      ],
      dedupeKey: 'ASSIGN_SURPLUS',
    });
  }

  if (budget.wants.difference > budget.wants.recommended * 0.1) {
    add({
      type: 'TRIM_WANTS',
      title: 'Trim flexible spending',
      body: `Flexible spending is ${inr(budget.wants.difference)} a month above the suggested share of income.`,
      priority: 45,
      impactAmount: budget.wants.difference,
      actionLabel: 'See spending',
      actionHref: '/activity',
      reasoning: [`Suggested: ${inr(budget.wants.recommended)}. Actual: ${inr(budget.wants.actual)}.`],
      dedupeKey: 'TRIM_WANTS',
    });
  }

  return drafts.sort((a, b) => b.priority - a.priority);
}
