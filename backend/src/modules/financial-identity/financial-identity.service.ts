import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { ENV } from '../../config/env.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { inr, num } from '../../shared/utils/money.js';
import { DemoDataService } from '../demo-data/demo-data.service.js';
import { FinancialIntelligenceService } from '../financial-intelligence/financial-intelligence.service.js';
import { GoalService } from '../goals/goal.service.js';
import {
  COMMUNITY_CATALOG,
  calculateCommunityRelevance,
  calculateInsightConfidence,
  processGoalRecommendations,
  recommendEducationalContent,
} from './financial-identity.engine.js';
import { classifyFinancialIdentity } from './financial-identity.scoring.js';
import {
  FinancialInsight,
  FinancialProfileDTO,
  GoalItem,
  OccupationType,
  UserFeatureVector,
} from './financial-identity.types.js';
import { CompleteOnboardingInput, UpdateFinancialProfileInput } from './financial-identity.validation.js';

type Profile = Prisma.FinancialProfileGetPayload<object>;

/** Share of declared income assumed to go on essentials until real spending is known. */
const ASSUMED_ESSENTIAL_SHARE = 0.45;
const MINIMUM_CONFIDENCE = 30;

/** Planning ranges in INR, used only when a member would rather not say what they earn. */
const INCOME_BY_OCCUPATION: Record<OccupationType, { min: number; max: number }> = {
  STUDENT: { min: 15000, max: 35000 },
  WORKING_PROFESSIONAL: { min: 45000, max: 105000 },
  FREELANCER: { min: 30000, max: 90000 },
  BUSINESS_OWNER: { min: 80000, max: 200000 },
  ENTREPRENEUR: { min: 80000, max: 200000 },
  HOMEMAKER: { min: 15000, max: 35000 },
  RETIRED: { min: 30000, max: 60000 },
  OTHER: { min: 30000, max: 60000 },
};

export function estimateMonthlyIncome(profile: FinancialProfileDTO): number {
  const { monthlyIncomeMin: min, monthlyIncomeMax: max } = profile;
  if (max) return Math.round(((min ?? 0) + max) / 2);
  if (min) return min;
  const range = profile.monthlyIncomeRange?.match(/(\d+)\s*-\s*(\d+)/);
  if (range) return Math.round((Number(range[1]) + Number(range[2])) / 2);
  const typical = INCOME_BY_OCCUPATION[profile.occupation];
  return Math.round((typical.min + typical.max) / 2);
}

const toDto = (p: Profile): FinancialProfileDTO => ({
  occupation: p.occupation,
  occupationDetails: p.occupationDetails ?? undefined,
  incomeSource: p.incomeSource ?? undefined,
  monthlyIncomeRange: p.monthlyIncomeRange ?? undefined,
  monthlyIncomeMin: p.monthlyIncomeMin == null ? undefined : num(p.monthlyIncomeMin),
  monthlyIncomeMax: p.monthlyIncomeMax == null ? undefined : num(p.monthlyIncomeMax),
  incomeFrequency: p.incomeFrequency ?? undefined,
  incomeStability: p.incomeStability ?? undefined,
  financialResponsibilities: p.financialResponsibilities ?? undefined,
  financialGoals: (p.financialGoals as unknown as GoalItem[] | null) ?? [],
  interests: p.interests,
  onboardingStep: p.onboardingStep,
  onboardingComplete: p.onboardingComplete,
});

const toFeatures = (profile: FinancialProfileDTO): UserFeatureVector => ({
  occupation: { category: profile.occupation, details: profile.occupationDetails },
  income: {
    source: profile.incomeSource,
    range: profile.monthlyIncomeRange,
    estimatedMonthly: estimateMonthlyIncome(profile),
    frequency: (profile.incomeFrequency ?? 'MONTHLY') as UserFeatureVector['income']['frequency'],
    stability: (profile.incomeStability ?? 'MODERATE') as UserFeatureVector['income']['stability'],
    hasIncome: true,
  },
  goals: profile.financialGoals ?? [],
  interests: profile.interests ?? [],
});

export class FinancialIdentityService {
  static async getProfile(userId: string): Promise<FinancialProfileDTO> {
    const profile = await prisma.financialProfile.findUnique({ where: { userId } });
    if (profile) return toDto(profile);
    return {
      occupation: 'WORKING_PROFESSIONAL',
      onboardingStep: 1,
      onboardingComplete: false,
      interests: [],
      financialGoals: [],
    };
  }

  /** Saves progress, so onboarding can be left and resumed. */
  static async updateProfile(userId: string, input: UpdateFinancialProfileInput): Promise<FinancialProfileDTO> {
    const { financialGoals, ...rest } = input;
    const data = { ...rest, financialGoals: financialGoals as unknown as Prisma.InputJsonValue | undefined };
    const row = await prisma.financialProfile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return toDto(row);
  }

  static async completeOnboarding(userId: string, input: CompleteOnboardingInput) {
    const wasComplete = (await this.getProfile(userId)).onboardingComplete;
    const classification = classifyFinancialIdentity(toFeatures(input as FinancialProfileDTO));
    const { financialGoals, ...rest } = input;
    const data = {
      ...rest,
      financialGoals: financialGoals as unknown as Prisma.InputJsonValue,
      onboardingStep: 5,
      onboardingComplete: true,
      profileScore: classification.overallScore,
      classifiedCategory: classification.suggestedPersona,
      metadata: classification as unknown as Prisma.InputJsonValue,
    };
    const profile = await EventBus.transaction(async (tx) => {
      const row = await tx.financialProfile.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      });
      await tx.user.update({ where: { id: userId }, data: { onboardingStep: 'ACTIVE' } });
      if (!wasComplete) {
        await EventBus.publish(tx, {
          type: 'user.onboarded',
          userId,
          payload: { occupation: input.occupation },
        });
      }
      return row;
    });

    if (!wasComplete) await this.createDeclaredGoals(userId, financialGoals as GoalItem[]);
    // Simulated history exists only in the sandbox and is labelled as such everywhere.
    if (ENV.SANDBOX_MODE) {
      await DemoDataService.initialize(userId, { persona: classification.suggestedPersona });
    }
    return {
      profile: toDto(profile),
      classification,
      ...(await this.getRecommendations(userId)),
      demoDataStatus: ENV.SANDBOX_MODE ? 'COMPLETED' : 'UNAVAILABLE',
    };
  }

  /** Goals entered during onboarding become real goals when they have a target. */
  private static async createDeclaredGoals(userId: string, goals: GoalItem[]) {
    for (const goal of goals) {
      if (!goal.targetAmount) continue;
      await GoalService.createGoal(userId, {
        title: goal.name,
        targetAmount: goal.targetAmount,
        currentAmount: Math.min(goal.currentSavings ?? 0, goal.targetAmount),
        category: goal.category,
        deadline: goal.targetDate || undefined,
      });
    }
  }

  /** Uses observed income and spending once there is enough of it, and declared income until then. */
  static async getRecommendations(userId: string) {
    const [profile, { picture }] = await Promise.all([
      this.getProfile(userId),
      FinancialIntelligenceService.getPicture(userId),
    ]);
    const features = toFeatures(profile);
    const isObserved = picture.confidence >= MINIMUM_CONFIDENCE && picture.monthlyIncome > 0;
    const declared = estimateMonthlyIncome(profile);
    const income = isObserved ? picture.monthlyIncome : declared;
    const essentials = isObserved ? picture.monthlyEssentials : Math.round(declared * ASSUMED_ESSENTIAL_SHARE);

    const { availableSavings, evaluatedGoals } = processGoalRecommendations({
      goals: profile.financialGoals ?? [],
      monthlyIncome: income,
      monthlyEssentialExpenses: essentials,
      monthlyDebtObligations: isObserved ? picture.monthlyDebtPayments : 0,
      profileCategory: profile.occupation,
    });

    const isDemo = isObserved && picture.dataSource !== 'LIVE';
    const confidenceScore = isObserved ? picture.confidence : calculateInsightConfidence(40, 70, 60);
    const basis = {
      confidenceScore,
      confidenceTier: confidenceScore >= 70 ? ('RELIABLE' as const) : ('ESTIMATE' as const),
      isDemo,
    };
    const source = isObserved
      ? `Based on ${picture.transactionCount} transactions${isDemo ? ', including demo data' : ''}.`
      : `Estimated from the income you entered, assuming ${ASSUMED_ESSENTIAL_SHARE * 100}% goes on essentials.`;
    const insights: FinancialInsight[] = [
      {
        id: 'insight_savings_capacity',
        type: 'SAVINGS_VELOCITY',
        title: 'What you could save each month',
        summary: `About ${inr(availableSavings)} is left each month after essentials and loan payments.`,
        metricLabel: 'Monthly savings capacity',
        metricValue: inr(availableSavings),
        direction: availableSavings > 0 ? 'UP' : 'NEUTRAL',
        explanation: `${source} Income minus essentials minus loan payments.`,
        ...basis,
      },
      {
        id: 'insight_essentials_share',
        type: 'BUDGET_UTILIZATION',
        title: 'Essentials as a share of income',
        summary: `Essentials take about ${inr(essentials)} of ${inr(income)} a month.`,
        metricLabel: 'Essentials',
        metricValue: `${Math.round((essentials / income) * 100)}%`,
        direction: 'NEUTRAL',
        explanation: source,
        ...basis,
      },
    ];
    return {
      goals: evaluatedGoals,
      communities: COMMUNITY_CATALOG.map((c) => calculateCommunityRelevance(features, c)).sort(
        (a, b) => b.relevanceScore - a.relevanceScore
      ),
      insights,
      content: recommendEducationalContent(features),
    };
  }
}
