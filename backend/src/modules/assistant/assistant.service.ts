import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { formatDay, startOfMonth } from '../../shared/utils/dates.js';
import { inr, num, sum } from '../../shared/utils/money.js';
import { AccountService } from '../accounts/account.service.js';
import { DashboardService } from '../dashboard/dashboard.service.js';
import { FeatureFlagService } from '../feature-flags/feature-flag.service.js';
import { categoryLabel } from '../financial-intelligence/financial-intelligence.engine.js';
import { FinancialIntelligenceService } from '../financial-intelligence/financial-intelligence.service.js';
import { GoalService } from '../goals/goal.service.js';
import { PlanningService } from '../planning/planning.service.js';
import { Decision } from '../planning/planning.types.js';
import { RecommendationService } from '../recommendations/recommendation.service.js';
import { ReputationService } from '../reputation/reputation.service.js';
import { PreferenceService } from '../settings/preference.service.js';
import { TripService } from '../trips/trip.service.js';
import { CashService } from '../cash/cash.service.js';
import { Intent, detectIntent, extractAmount, extractPeriod, findCategory, findMerchant } from './assistant.engine.js';

interface Answer {
  text: string;
  /** The figures the text was written from, stored so an answer can be checked later. */
  context?: Record<string, unknown>;
  dataSource?: string;
}

const HISTORY = 50;
const HELP =
  'I can explain your balance, income, spending, safe-to-spend amount, goals, trips, loans, subscriptions, cash, upcoming payments and emergency fund. Try "How much can I safely spend?" or "What did I spend on food last month?"';

const ADVICE =
  'I do not recommend shares, funds, banks, loans or insurance. ONE is not a licensed adviser. I can tell you what you can afford, for example: "Can I afford ₹5,000?"';

const VERDICT: Record<Decision, string> = {
  YES: 'Yes, that looks comfortable.',
  CAUTION: 'It is possible, but tight.',
  NO: 'I would hold off.',
  INSUFFICIENT_DATA: 'I cannot judge that yet.',
};

/**
 * Explains figures that the engines calculated. It never calculates or approves anything itself
 * and it does not use a language model, so every number in an answer can be traced.
 */
export class AssistantService {
  static async history(userId: string) {
    const rows = await prisma.chatMessage.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: HISTORY,
    });
    return rows.reverse();
  }

  static async clear(userId: string) {
    const { count } = await prisma.chatMessage.deleteMany({ where: { userId } });
    return { deleted: count };
  }

  static async send(userId: string, content: string) {
    await FeatureFlagService.assertEnabled('assistant.chat');
    const { privacy } = await PreferenceService.get(userId);
    const intent = detectIntent(content);
    const answer: Answer = privacy.personalisedAssistant
      ? await this.answer(userId, intent, content)
      : { text: 'Personal answers are off. Turn on the personalised assistant under Settings to ask about your own money.' };
    const isDemo = answer.dataSource === 'DEMO' || answer.dataSource === 'MIXED';
    const text = isDemo ? `${answer.text}\n\nThis includes demo data.` : answer.text;

    const question = await prisma.chatMessage.create({ data: { userId, role: 'user', content, intent } });
    const reply = await prisma.chatMessage.create({
      data: {
        userId,
        role: 'assistant',
        content: text,
        intent,
        context: (answer.context ?? {}) as Prisma.InputJsonValue,
      },
    });
    return { question, reply };
  }

  private static answer(userId: string, intent: Intent, question: string): Promise<Answer> {
    const amount = extractAmount(question);
    switch (intent) {
      case 'LEND':
        return this.lend(userId, amount);
      case 'TRIP':
        return this.trips(userId, amount);
      case 'GOAL':
        return this.goals(userId);
      case 'SAFE_TO_SPEND':
        return this.safeToSpend(userId, amount);
      case 'EMERGENCY_FUND':
        return this.emergencyFund(userId);
      case 'DEBT':
        return this.debts(userId);
      case 'UPCOMING':
        return this.upcoming(userId);
      case 'REPUTATION':
        return this.reputation(userId);
      case 'SUGGESTIONS':
        return this.suggestions(userId);
      case 'SPENDING':
        return this.spending(userId, question);
      case 'SUBSCRIPTIONS':
        return this.subscriptions(userId);
      case 'CASH':
        return this.cash(userId);
      case 'BALANCE':
        return this.balance(userId);
      case 'INCOME':
        return this.income(userId);
      case 'LARGEST':
        return this.largest(userId, question);
      case 'ADVICE':
        return Promise.resolve({ text: ADVICE });
      case 'OVERVIEW':
        return this.overview(userId);
      case 'HELP':
        return this.spendingAt(userId, question).then((answer) => answer ?? { text: HELP });
    }
  }

  private static async lend(userId: string, amount: number | null): Promise<Answer> {
    if (!(await FeatureFlagService.isEnabled('lending.sandbox'))) return { text: 'Lending between members is on hold for now.' };
    if (!amount) return { text: 'How much are you thinking of lending? For example: "Can I afford to lend ₹2,000?"' };
    const decision = await PlanningService.canLendMoney(userId, amount);
    return {
      text: `${VERDICT[decision.decision]} ${decision.reasoning.join(' ')} Community lending is a sandbox, so no real money moves.`,
      context: { decision },
      dataSource: decision.dataSource,
    };
  }

  private static async trips(userId: string, amount: number | null): Promise<Answer> {
    if (amount) {
      const decision = await PlanningService.canAffordTrip(userId, { budget: amount });
      return {
        text: `For a ${inr(amount)} trip in about six months: ${VERDICT[decision.decision]} ${decision.reasoning.join(' ')}`,
        context: { decision },
        dataSource: decision.dataSource,
      };
    }
    const open = (await TripService.listUserTrips(userId)).filter((t) => t.status !== 'completed').slice(0, 3);
    if (open.length === 0) return { text: 'You have no trips planned. Add one under Trips and I can tell you if it fits your budget.' };
    const decisions = await Promise.all(
      open.map((t) =>
        PlanningService.canAffordTrip(userId, {
          budget: t.budget,
          saved: t.saved,
          startDate: t.startDate?.toISOString(),
        })
      )
    );
    return {
      text: open
        .map(
          (t, i) =>
            `${t.destination}: ${inr(t.saved)} of ${inr(t.budget)} saved. ${VERDICT[decisions[i].decision]} ${decisions[i].reasoning.join(' ')}`
        )
        .join('\n\n'),
      context: { trips: open.map((t, i) => ({ id: t.id, decision: decisions[i] })) },
      dataSource: decisions[0].dataSource,
    };
  }

  private static async goals(userId: string): Promise<Answer> {
    const open = (await GoalService.listUserGoals(userId)).filter((g) => !g.isCompleted);
    if (open.length === 0) return { text: 'You have no open goals. Create one under Goals to start tracking it.' };
    const lines = open
      .slice(0, 5)
      .map(
        (g) =>
          `${g.title}: ${inr(g.saved)} of ${inr(g.target)} (${g.progress}%), about ${g.etaMonths} month${g.etaMonths === 1 ? '' : 's'} at ${inr(g.monthly)} a month.`
      );
    return {
      text: lines.join('\n'),
      context: { goals: open.map(({ id, saved, target, monthly, etaMonths }) => ({ id, saved, target, monthly, etaMonths })) },
      dataSource: open.some((g) => g.isDemo) ? 'DEMO' : 'LIVE',
    };
  }

  private static async safeToSpend(userId: string, amount: number | null): Promise<Answer> {
    const safe = await PlanningService.safeToSpend(userId);
    const { dataSource } = safe;
    if (safe.amount == null) return { text: safe.reasoning.join(' '), context: { safe }, dataSource };
    const verdict = !amount
      ? `You can safely spend about ${inr(safe.amount)} more this month.`
      : amount <= safe.amount
        ? `Yes. ${inr(amount)} fits within the ${inr(safe.amount)} you can still spend this month.`
        : `${inr(amount)} is more than the ${inr(safe.amount)} you can safely spend this month.`;
    return { text: `${verdict} ${safe.reasoning.join(' ')}`, context: { safe, amount }, dataSource };
  }

  private static async emergencyFund(userId: string): Promise<Answer> {
    const [plan, { picture }] = await Promise.all([
      PlanningService.emergencyFund(userId),
      FinancialIntelligenceService.getPicture(userId),
    ]);
    if (picture.dataSource === 'NONE' || plan.current == null) {
      return { text: 'I do not know your balance yet. It appears once an alert from your bank mentions it.' };
    }
    if (plan.shortfall == null) return { text: `${plan.reasoning.join(' ')} I need those to work out an emergency fund.`, context: { plan } };
    const status =
      plan.shortfall === 0
        ? 'Your emergency fund is complete.'
        : `You are ${inr(plan.shortfall)} short of it.${plan.monthsToTarget ? ` Saving ${inr(plan.suggestedMonthly)} a month gets there in about ${plan.monthsToTarget} months.` : ''}`;
    return {
      text: `${plan.reasoning.join(' ')} That makes the target ${inr(plan.targetAmount)}, and ${inr(plan.current)} is available now. ${status}`,
      context: { plan },
      dataSource: picture.dataSource,
    };
  }

  private static async debts(userId: string): Promise<Answer> {
    const { picture } = await FinancialIntelligenceService.getPicture(userId);
    const { dataSource, upcomingDebts: debts } = picture;
    if (debts.length === 0) return { text: 'You have no active loans in ONE.', dataSource: 'LIVE' };
    const share = picture.debtToIncome == null ? '' : ` That is ${Math.round(picture.debtToIncome * 100)}% of your income.`;
    return {
      text: `You owe ${inr(picture.totalDebt)} in total and pay ${inr(picture.monthlyDebtPayments)} a month.${share}\n${debts
        .map((d) => `${d.label}: ${inr(d.outstanding)} left, ${inr(d.monthlyPayment)} a month.`)
        .join('\n')}`,
      context: { debts },
      dataSource,
    };
  }

  private static async upcoming(userId: string): Promise<Answer> {
    const [events, { picture }] = await Promise.all([
      DashboardService.calendar(userId),
      FinancialIntelligenceService.getPicture(userId),
    ]);
    if (events.length === 0) return { text: 'Nothing is due in the next few months.' };
    const next = events.slice(0, 6);
    return {
      text: `Coming up:\n${next.map((e) => `${e.date}: ${e.title}`).join('\n')}`,
      context: { events: next },
      dataSource: picture.dataSource,
    };
  }

  private static async reputation(userId: string): Promise<Answer> {
    const profile = await ReputationService.getProfile(userId);
    return {
      text: `Your reputation is ${profile.score} out of ${profile.max}, "${profile.title}". Reaching goals and helping other members raise it.`,
      context: { score: profile.score },
    };
  }

  private static async suggestions(userId: string): Promise<Answer> {
    const [items, { picture }] = await Promise.all([
      RecommendationService.list(userId, 3),
      FinancialIntelligenceService.getPicture(userId),
    ]);
    if (items.length === 0) return { text: 'Nothing needs your attention right now.' };
    return {
      text: items.map((r, i) => `${i + 1}. ${r.title}. ${r.body}`).join('\n'),
      context: { recommendations: items.map((r) => r.id) },
      dataSource: picture.dataSource,
    };
  }

  private static async spending(userId: string, question: string): Promise<Answer> {
    const specific = await this.spendingAt(userId, question);
    if (specific) return specific;
    const { picture } = await FinancialIntelligenceService.getPicture(userId);
    if (picture.categories.length === 0) return { text: 'There is no spending to look at yet.' };
    const top = picture.categories.slice(0, 5);
    return {
      text: `You spend about ${inr(picture.monthlyExpenses)} a month. Over the last ${picture.windowDays} days the largest categories were:\n${top
        .map((c) => `${categoryLabel(c.category)}: ${inr(c.amount)} (${Math.round(c.share)}%)`)
        .join('\n')}`,
      context: { monthlyExpenses: picture.monthlyExpenses, categories: top },
      dataSource: picture.dataSource,
    };
  }

  /** Answers questions about one shop, one category or one period. Null when the question names none of them. */
  private static async spendingAt(userId: string, question: string): Promise<Answer | null> {
    const now = new Date();
    const all = await FinancialIntelligenceService.loadTransactions(userId);
    const spent = all.filter((t) => t.type === 'EXPENSE' && t.status === 'COMPLETED');
    const merchant = findMerchant(question, [...new Set(spent.flatMap((t) => (t.merchant ? [t.merchant] : [])))]);
    const category = merchant ? null : findCategory(question);
    const named = extractPeriod(question, now);
    if (!merchant && !category && !named) return null;

    const period = named ?? { from: startOfMonth(now), to: now, label: 'this month' };
    const rows = spent.filter(
      (t) =>
        t.date >= period.from &&
        t.date <= period.to &&
        (!merchant || t.merchant === merchant) &&
        (!category || t.category === category)
    );
    const on = merchant ? ` at ${merchant}` : category ? ` on ${categoryLabel(category).toLowerCase()}` : '';
    const dataSource = rows.some((t) => t.isDemo) ? 'DEMO' : 'LIVE';
    if (rows.length === 0) return { text: `I found no spending${on} ${period.label}.`, dataSource };
    const biggest = [...rows].sort((a, b) => b.amount - a.amount).slice(0, 3);
    return {
      text: `You spent ${inr(sum(rows.map((t) => t.amount)))}${on} ${period.label}, in ${rows.length} payment${rows.length === 1 ? '' : 's'}.\nLargest:\n${biggest
        .map((t) => `${formatDay(t.date)}: ${t.merchant ?? t.title}, ${inr(t.amount)}`)
        .join('\n')}`,
      context: { from: period.from.toISOString(), to: period.to.toISOString(), merchant, category, transactions: rows.length },
      dataSource,
    };
  }

  private static async subscriptions(userId: string): Promise<Answer> {
    const { picture } = await FinancialIntelligenceService.getPicture(userId);
    if (picture.recurring.length === 0) return { text: 'I have not seen any payment repeat yet. It takes a few months of history.' };
    const byCost = [...picture.recurring].sort((a, b) => b.averageAmount - a.averageAmount).slice(0, 8);
    return {
      text: `These payments repeat:\n${byCost
        .map((r) => `${r.label}: about ${inr(r.averageAmount)} each time, next around ${formatDay(r.nextExpectedDate)}.`)
        .join('\n')}\n\nI can see what you pay, but not what you use. Start with the ones you have not opened this month.`,
      context: { recurring: byCost.map((r) => r.key) },
      dataSource: picture.dataSource,
    };
  }

  private static async cash(userId: string): Promise<Answer> {
    const { inHand, spentThisMonth, withdrawnThisMonth } = await CashService.overview(userId);
    return {
      text: `You should have about ${inr(Math.max(0, inHand))} in cash. This month you withdrew ${inr(withdrawnThisMonth)} and recorded ${inr(spentThisMonth)} of cash spending.`,
      context: { inHand, spentThisMonth, withdrawnThisMonth },
    };
  }

  /** Balances come from linked banks and from bank alerts, so each one says how old it is. */
  private static async balance(userId: string): Promise<Answer> {
    const accounts = (await AccountService.list(userId)).filter(
      (a) => a.isConnected && (a.accountType === 'SAVINGS' || a.accountType === 'CHECKING')
    );
    if (accounts.length === 0) {
      return { text: 'I do not know your balance yet. It appears once an alert from your bank mentions it.' };
    }
    const { picture } = await FinancialIntelligenceService.getPicture(userId);
    const total = sum(accounts.map((a) => a.balance));
    return {
      text: `${inr(total)} across ${accounts.length} account${accounts.length === 1 ? '' : 's'}:\n${accounts
        .map((a) => `${a.bankName} ${a.accountNumberMasked.slice(-4)}: ${inr(a.balance)}${a.balanceAt ? `, as of ${formatDay(a.balanceAt)}` : ''}`)
        .join('\n')}`,
      context: { total, accounts: accounts.map((a) => a.id) },
      dataSource: picture.dataSource,
    };
  }

  private static async income(userId: string): Promise<Answer> {
    const { picture, transactions } = await FinancialIntelligenceService.getPicture(userId);
    const latest = transactions
      .filter((t) => t.type === 'INCOME' && t.status === 'COMPLETED')
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, 3);
    if (latest.length === 0) return { text: 'I have not seen any money come in yet.' };
    return {
      text: `About ${inr(picture.monthlyIncome)} comes in each month. Latest:\n${latest
        .map((t) => `${formatDay(t.date)}: ${t.merchant ?? t.title}, ${inr(t.amount)}`)
        .join('\n')}`,
      context: { monthlyIncome: picture.monthlyIncome },
      dataSource: picture.dataSource,
    };
  }

  /** The largest payments in the period asked about, or this month. */
  private static async largest(userId: string, question: string): Promise<Answer> {
    const answer = await this.spendingAt(userId, extractPeriod(question, new Date()) ? question : `${question} this month`);
    return answer ?? { text: 'I found no spending this month.' };
  }

  private static async overview(userId: string): Promise<Answer> {
    const { picture, transactions } = await FinancialIntelligenceService.getPicture(userId);
    if (picture.dataSource === 'NONE') return { text: 'There are no payments yet. Turn on automatic tracking or add a cash payment first.' };
    const history = FinancialIntelligenceService.monthlyHistory(transactions, 6).filter((m) => m.income || m.expenses);
    const net = sum(history.map((m) => num(m.net)));
    const health =
      picture.health.score == null ? '' : ` Your financial health is ${picture.health.score} out of 100 (${picture.health.label.toLowerCase()}).`;
    return {
      text: `On average ${inr(picture.monthlyIncome)} comes in and ${inr(picture.monthlyExpenses)} goes out each month, plus ${inr(picture.monthlyDebtPayments)} in loan payments. Over ${history.length} month${history.length === 1 ? '' : 's'} with activity, since ${formatDay(history[0]?.from ?? picture.asOf)}, you are ${net >= 0 ? 'up' : 'down'} ${inr(Math.abs(net))} before loan payments.${health}`,
      context: { monthlyIncome: picture.monthlyIncome, monthlyExpenses: picture.monthlyExpenses, net },
      dataSource: picture.dataSource,
    };
  }
}
