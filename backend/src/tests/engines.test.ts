import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectIntent, extractAmount } from '../modules/assistant/assistant.engine.js';
import { balanceHistory, headline, spendingPace } from '../modules/dashboard/dashboard.engine.js';
import { buildPicture } from '../modules/financial-intelligence/financial-intelligence.engine.js';
import { TxInput } from '../modules/financial-intelligence/financial-intelligence.types.js';
import { categoryFromWords } from '../modules/spending-categorization/rules/word-rules.js';
import { SpendingAggregationService } from '../modules/spending-categorization/spending-aggregation.service.js';
import { buildSchedule, canTransition } from '../modules/lending/lending.engine.js';
import { canAffordTrip, canLendMoney, emergencyFund, safeToSpend } from '../modules/planning/planning.engine.js';
import { POLICY_DEFINITIONS } from '../modules/policies/policy.registry.js';
import { calculatePeriodDateRange } from '../modules/spending-analytics/utils/date-filter.utils.js';
import { createGoalSchema } from '../modules/goals/goal.schema.js';
import '../shared/utils/error-messages.js';

const NOW = new Date('2026-06-16T06:30:00Z'); // Noon in India, half way through June

let id = 0;
const tx = (type: TxInput['type'], amount: number, date: string, category: string): TxInput => ({
  id: String(id++), title: category, merchant: category, amount, type, category, status: 'COMPLETED', date: new Date(date), isDemo: false,
});

/** A steady ₹60,000 income with ₹30,000 of spending, two thirds of it essential. */
const history = ['2026-03', '2026-04', '2026-05', '2026-06'].flatMap((month) => [
  tx('INCOME', 60000, `${month}-01T06:00:00Z`, 'SALARY'),
  tx('EXPENSE', 15000, `${month}-03T06:00:00Z`, 'RENT'),
  tx('EXPENSE', 5000, `${month}-06T06:00:00Z`, 'GROCERIES'),
  ...Array.from({ length: 10 }, (_, i) =>
    tx('EXPENSE', 1000, `${month}-${String(i + 2).padStart(2, '0')}T08:00:00Z`, 'FOOD')
  ),
]);

const picture = (overrides: Partial<Parameters<typeof buildPicture>[0]> = {}) =>
  buildPicture({
    now: NOW,
    transactions: history,
    liquidBalance: 200000,
    earmarked: 0,
    debts: [],
    policy: POLICY_DEFINITIONS.intelligence.defaults,
    policyVersion: 'intelligence@1',
    ...overrides,
  });
const context = (overrides?: Parameters<typeof picture>[0]) => ({
  picture: picture(overrides),
  policy: POLICY_DEFINITIONS.planning.defaults,
  policyVersion: 'planning@1',
});

test('the picture averages income, essentials and surplus', () => {
  const p = picture();
  assert.equal(p.dataSource, 'LIVE');
  assert.ok(Math.abs(p.monthlyIncome - 60000) < 3000, String(p.monthlyIncome));
  assert.ok(Math.abs(p.monthlyEssentials - 20000) < 1500, String(p.monthlyEssentials));
  assert.ok(p.monthlySurplus > 25000);
  assert.ok((p.health.score ?? 0) >= 70);
});

test('no data gives no score and no verdict', () => {
  const empty = context({ transactions: [], liquidBalance: null });
  assert.equal(empty.picture.health.score, null);
  assert.equal(canAffordTrip(empty, { budget: 10000, saved: 0, monthsUntil: 3 }).decision, 'INSUFFICIENT_DATA');
  assert.equal(canLendMoney(empty, { amount: 500 }).decision, 'INSUFFICIENT_DATA');
  assert.equal(safeToSpend(empty, { goalsMonthly: 0 }).amount, null);
});

test('trip answers change with the size of the trip', () => {
  const ctx = context({ liquidBalance: 0 });
  const decide = (budget: number, monthsUntil: number) => canAffordTrip(ctx, { budget, saved: 0, monthsUntil }).decision;
  assert.equal(decide(30000, 6), 'YES');
  assert.equal(decide(120000, 6), 'CAUTION');
  assert.equal(decide(900000, 6), 'NO');
  assert.equal(canAffordTrip(ctx, { budget: 5000, saved: 5000, monthsUntil: 1 }).decision, 'YES');
});

test('lending keeps an emergency buffer', () => {
  assert.equal(canLendMoney(context(), { amount: 2000 }).decision, 'YES');
  assert.equal(canLendMoney(context(), { amount: 100000 }).decision, 'NO');
});

test('safe to spend falls with goals and never goes below zero', () => {
  const free = safeToSpend(context(), { goalsMonthly: 0 }).amount!;
  assert.equal(Math.round(free - safeToSpend(context(), { goalsMonthly: 5000 }).amount!), 5000);
  assert.equal(safeToSpend(context(), { goalsMonthly: 500000 }).amount, 0);
  assert.equal(safeToSpend(context({ liquidBalance: 300 }), { goalsMonthly: 0 }).amount, 300);
});

test('two salaries within 35 days are not read as a doubled income', () => {
  const p = picture({
    transactions: [
      tx('INCOME', 60000, '2026-05-12T06:00:00Z', 'SALARY'),
      tx('INCOME', 60000, '2026-06-11T06:00:00Z', 'SALARY'),
    ],
  });
  assert.equal(p.monthlyIncome, 60000);
});

test('without essential costs there is no emergency target, rather than a finished one', () => {
  const plan = emergencyFund(context({ transactions: [tx('INCOME', 60000, '2026-06-01T06:00:00Z', 'SALARY')] }));
  assert.equal(plan.shortfall, null);
});

test('a refunded purchase is not counted as spending', () => {
  const row = { id: '1', amount: 500, category: 'SHOPPING', type: 'EXPENSE', date: new Date() };
  const total = (status: string) => SpendingAggregationService.aggregateDistribution([{ ...row, status }]).totalNetSpend;
  assert.equal(total('COMPLETED'), 500);
  assert.equal(total('REFUNDED'), 0);
});

test('plain words name the category when the shop is unknown', () => {
  assert.equal(categoryFromWords('house rent'), 'RENT');
  assert.equal(categoryFromWords('school fees'), 'EDUCATION');
  assert.equal(categoryFromWords('nhai toll'), 'TRANSPORT');
  assert.equal(categoryFromWords('current affairs'), null);
  assert.equal(categoryFromWords('ramesh kumar'), null);
});

test('the assistant knows income, largest payments and what it must not advise on', () => {
  assert.equal(detectIntent('What is my salary?'), 'INCOME');
  assert.equal(detectIntent('biggest expense this month'), 'LARGEST');
  assert.equal(detectIntent('should I buy Tata shares?'), 'ADVICE');
  assert.equal(detectIntent('Which bank is best for a loan?'), 'ADVICE');
  assert.equal(detectIntent('Can I afford ₹5,000?'), 'SAFE_TO_SPEND');
  assert.equal(detectIntent('mera kharcha kitna hai'), 'SPENDING');
});

test('the emergency target covers six months of essentials on a steady income', () => {
  const plan = emergencyFund(context());
  assert.equal(plan.targetMonths, 6);
  assert.equal(plan.targetAmount, Math.round(picture().monthlyEssentials * 600) / 100);
});

test('a loan schedule adds up exactly', () => {
  const { emi, totalRepayable, installments } = buildSchedule(10000, 12, 12, NOW);
  assert.ok(Math.abs(emi - 888.49) < 0.02, String(emi));
  const paise = (pick: (i: (typeof installments)[number]) => number) =>
    installments.reduce((total, i) => total + Math.round(pick(i) * 100), 0);
  assert.equal(paise((i) => i.principal), 10000 * 100);
  assert.equal(paise((i) => i.amount), Math.round(totalRepayable * 100));
});

test('lending statuses cannot be skipped', () => {
  assert.equal(canTransition('REQUESTED', 'ACTIVE'), false);
  assert.equal(canTransition('MATCHING', 'AGREEMENT_PENDING'), true);
  assert.equal(canTransition('COMPLETED', 'ACTIVE'), false);
});

test('periods follow the Indian calendar', () => {
  // 20:00 UTC on 31 May is already 1 June in India
  const { startDate, endDate } = calculatePeriodDateRange('THIS_MONTH', undefined, undefined, new Date('2026-05-31T20:00:00Z'));
  assert.equal(startDate.toISOString(), '2026-05-31T18:30:00.000Z');
  assert.equal(endDate.toISOString(), '2026-06-30T18:29:59.999Z');
  const newYear = calculatePeriodDateRange('THIS_YEAR', undefined, undefined, new Date('2026-12-31T20:00:00Z'));
  assert.equal(newYear.startDate.toISOString(), '2026-12-31T18:30:00.000Z');
});

test('spending pace compares the same part of each month', () => {
  const pace = spendingPace(history, NOW);
  assert.equal(pace.changePercent, 0);
  assert.equal(headline(pace, picture()), 'Your spending matches this point last month.');
  assert.match(headline({ current: 29000, previous: 1500, changePercent: 1833 }, picture()), /₹29,000 this month.*₹1,500/);
});

test('the balance line works backwards from today', () => {
  const month = (net: number) => ({ from: NOW, income: Math.max(0, net), expenses: Math.max(0, -net), net });
  const points = balanceHistory(1000, [month(0), month(500), month(-200)]);
  assert.deepEqual(points.map((p) => p.value), [700, 1200, 1000]);
  // Income of 5000 with only 1000 left cannot be the whole story, so nothing below zero is drawn
  assert.deepEqual(balanceHistory(1000, [month(5000), month(-200)]).map((p) => p.value), [1200, 1000]);
});

test('the assistant reads Indian amounts and questions', () => {
  assert.equal(extractAmount('Can I lend ₹2,500?'), 2500);
  assert.equal(extractAmount('a 1.5 lakh trip'), 150000);
  assert.equal(extractAmount('5k for a phone'), 5000);
  assert.equal(extractAmount('over the last 6 months'), null);
  assert.equal(detectIntent('Can I afford to lend ₹200 in the community pool?'), 'LEND');
  assert.equal(detectIntent('Am I still on track for my Tokyo trip next spring?'), 'TRIP');
  assert.equal(detectIntent('How much can I safely spend on dining this weekend?'), 'SAFE_TO_SPEND');
  assert.equal(detectIntent('Summarize my financial trajectory over the last 6 months'), 'OVERVIEW');
  assert.equal(detectIntent('zzz'), 'HELP');
});

test('a refused value is explained in plain words', async () => {
  const goal = { title: 'New phone', target: 30_000, saved: 0, monthly: 2_500 };
  const messageFor = async (change: object) => {
    const result = await createGoalSchema.safeParseAsync({ body: { ...goal, ...change } });
    return result.error?.issues[0].message;
  };
  assert.equal(await messageFor({ target: 3_000_020_000 }), 'That number is too big. The most is 1,00,00,00,000');
  assert.equal(await messageFor({ title: 'x'.repeat(200) }), 'That is too long. The most is 120 letters');
  assert.equal(await messageFor({ target: 'abc' }), 'Enter a number');
  assert.equal(await messageFor({ title: undefined }), 'Something is missing. Please fill in every box');
  assert.equal(await messageFor({ title: '' }), 'Title is required');
});
